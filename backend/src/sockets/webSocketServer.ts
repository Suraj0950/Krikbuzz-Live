import type { IncomingMessage, Server } from 'node:http';
import { WS_CLOSE } from '@krikbuzz/shared';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import type { Metrics } from '../config/metrics';
import { matchRepository } from '../repositories/match.repository';
import { wsQuerySchema } from '../validators/query.validators';
import type { FrameSink } from './fanConnection';
import type { MatchHub } from './matchHub';

const PING_MS = 25_000;

function clientIp(request: IncomingMessage, trustedHops: number): string {
  const forwarded = String(request.headers['x-forwarded-for'] ?? '').split(',').map((ip) => ip.trim()).filter(Boolean);
  // Only the entries appended by our own proxies are trustworthy, counted from the right.
  return (trustedHops > 0 && forwarded.at(-trustedHops)) || request.socket.remoteAddress || 'unknown';
}

const toSink = (socket: WebSocket): FrameSink => ({
  get bufferedAmount() {
    return socket.bufferedAmount;
  },
  get isOpen() {
    return socket.readyState === socket.OPEN;
  },
  send: (raw) => socket.send(raw, (error) => error && socket.terminate()),
  close: (code, reason) => socket.close(code, reason),
});

export interface MatchSocketServer {
  close(): Promise<void>;
}

/** Serves `/ws?matchId=demo&since=123` on an existing HTTP server. */
export function attachWebSocketServer(server: Server, hub: MatchHub, env: Env, metrics: Metrics, logger: Logger): MatchSocketServer {
  // Fans only listen, so inbound frames are capped very small.
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024, perMessageDeflate: false });
  const alive = new WeakSet<WebSocket>();
  const connectionsByIp = new Map<string, number>();

  wss.on('connection', (socket, request) => {
    const ip = clientIp(request, env.TRUST_PROXY_HOPS);
    const openFromIp = (connectionsByIp.get(ip) ?? 0) + 1;
    connectionsByIp.set(ip, openFromIp);
    metrics.wsConnections.inc();
    alive.add(socket);

    let matchId = '';
    const sink = toSink(socket);

    socket.on('pong', () => alive.add(socket));
    socket.on('error', (error) => logger.debug({ err: error }, 'Socket error'));
    socket.on('close', () => {
      metrics.wsConnections.dec();
      const remaining = (connectionsByIp.get(ip) ?? 1) - 1;
      if (remaining > 0) connectionsByIp.set(ip, remaining);
      else connectionsByIp.delete(ip);
      // Also covers a socket that closes while its join is still in progress.
      if (matchId) hub.leave(matchId, sink);
    });

    if (openFromIp > env.WS_MAX_CONNECTIONS_PER_IP) {
      socket.close(WS_CLOSE.tooManyConnections, 'Too many connections');
      return;
    }

    void (async () => {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const query = wsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
      if (!query.success) return socket.close(WS_CLOSE.badRequest, 'Invalid matchId or since');
      if (!(await matchRepository.exists(query.data.matchId))) return socket.close(WS_CLOSE.unknownMatch, 'Match not found');
      if (!sink.isOpen) return;
      matchId = query.data.matchId;
      await hub.join(matchId, query.data.since ?? null, sink);
    })().catch((error: unknown) => {
      logger.warn({ err: error }, 'WebSocket join failed');
      socket.close(1011, 'Unable to join match');
    });
  });

  const pinger = setInterval(() => {
    for (const socket of wss.clients) {
      if (!alive.has(socket)) {
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      socket.ping();
    }
  }, PING_MS);

  return {
    async close() {
      clearInterval(pinger);
      // 1012 "service restart": clients reconnect elsewhere and resume from their last sequence.
      for (const socket of wss.clients) socket.close(1012, 'Server restarting');
      const force = setTimeout(() => wss.clients.forEach((socket) => socket.terminate()), 2000);
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      clearTimeout(force);
    },
  };
}
