import { randomUUID } from 'node:crypto';
import type { ServerFrame } from '@krikbuzz/shared';
import type { Redis } from 'ioredis';
import type { Logger } from '../config/logger';
import type { Metrics } from '../config/metrics';
import type { EventBus } from '../events/eventBus';
import { ballRepository } from '../repositories/ball.repository';
import { FanConnection, type FrameSink } from './fanConnection';

const RECONCILE_MS = 2000;
const TICKS_PER_HEARTBEAT = 3;
const SUBSCRIBE_TIMEOUT_MS = 2000;
const PRESENCE_TTL_MS = 20_000;

interface Room {
  connections: Map<FrameSink, FanConnection>;
  subscribed: Promise<() => Promise<void>>;
}

/**
 * Bridges the event bus to the sockets held by this process. Holds no authoritative state, so
 * any number of hubs can run side by side and a client may reconnect to any of them.
 */
export class MatchHub {
  private readonly rooms = new Map<string, Room>();
  private readonly instanceId = randomUUID();
  private readonly timer: NodeJS.Timeout;
  private ticks = 0;
  private reconciling = false;

  constructor(
    private readonly bus: EventBus,
    private readonly redis: Redis,
    private readonly prefix: string,
    private readonly metrics: Metrics,
    private readonly logger: Logger,
  ) {
    this.timer = setInterval(() => void this.reconcile(), RECONCILE_MS);
  }

  /**
   * Joins a client. The order is what makes the replay/live handoff safe:
   * register (buffering) -> live subscription confirmed -> read snapshot -> replay -> drain -> live.
   */
  async join(matchId: string, since: number | null, sink: FrameSink): Promise<void> {
    const connection = new FanConnection(matchId, sink, ballRepository, since ?? 0, () => this.metrics.wsGaps.inc());
    const room = this.openRoom(matchId);
    room.connections.set(sink, connection);

    // If Redis is down the subscription completes later; reconcile() keeps clients moving meanwhile.
    await Promise.race([
      room.subscribed.catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, SUBSCRIBE_TIMEOUT_MS).unref()),
    ]);

    const snapshotSeq = await ballRepository.lastSeq(matchId);
    // A position beyond the log means the match was reset; waiting for it would stall forever.
    const isReset = since !== null && since > snapshotSeq;
    if (since === null || isReset) connection.startFrom(snapshotSeq);

    this.sendFrame(connection, {
      type: 'welcome',
      matchId,
      data: { lastSeq: snapshotSeq, since: connection.lastDeliveredSeq, reset: isReset },
    });
    await connection.syncTo(snapshotSeq);
    this.sendFrame(connection, { type: 'synced', matchId, data: { lastSeq: connection.lastDeliveredSeq } });
  }

  leave(matchId: string, sink: FrameSink): void {
    const room = this.rooms.get(matchId);
    if (!room?.connections.delete(sink) || room.connections.size > 0) return;
    this.rooms.delete(matchId);
    room.subscribed.then((unsubscribe) => unsubscribe()).catch(() => undefined);
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    const matchIds = [...this.rooms.keys()];
    this.rooms.clear();
    await Promise.all(matchIds.map((id) => this.redis.hdel(this.presenceKey(id), this.instanceId).catch(() => 0)));
  }

  private openRoom(matchId: string): Room {
    let room = this.rooms.get(matchId);
    if (!room) {
      const connections: Room['connections'] = new Map();
      room = { connections, subscribed: this.bus.subscribe(matchId, (frame, raw) => this.fanOut(connections, frame, raw)) };
      room.subscribed.catch((error: unknown) => this.logger.warn({ err: error, matchId }, 'Live subscription failed'));
      this.rooms.set(matchId, room);
    }
    return room;
  }

  private fanOut(connections: Room['connections'], frame: ServerFrame, raw: string): void {
    this.metrics.wsFrames.inc({ kind: frame.type }, connections.size);
    if (frame.type === 'ball') for (const connection of connections.values()) connection.onLiveBall(frame.seq, raw);
    else for (const connection of connections.values()) connection.sendRaw(raw);
  }

  private sendFrame(connection: FanConnection, frame: ServerFrame): void {
    connection.sendRaw(JSON.stringify(frame));
  }

  /**
   * Safety net for lost Pub/Sub messages. Gap detection alone only notices a lost ball when the
   * next one arrives; comparing with the database also covers a lost final ball or a Redis outage.
   */
  private async reconcile(): Promise<void> {
    if (this.reconciling) return;
    this.reconciling = true;
    this.ticks += 1;
    const isHeartbeat = this.ticks % TICKS_PER_HEARTBEAT === 0;
    try {
      for (const [matchId, { connections }] of this.rooms) {
        const lastSeq = await ballRepository.lastSeq(matchId);
        for (const connection of connections.values()) connection.catchUp(lastSeq);
        if (!isHeartbeat) continue;
        const viewers = await this.countViewers(matchId, connections.size);
        const raw = JSON.stringify({ type: 'heartbeat', matchId, data: { lastSeq, viewers } } satisfies ServerFrame);
        for (const connection of connections.values()) connection.sendRaw(raw);
      }
    } catch (error) {
      this.logger.warn({ err: error }, 'Reconcile pass failed');
    } finally {
      this.reconciling = false;
    }
  }

  private presenceKey(matchId: string): string {
    return `${this.prefix}:presence:${matchId}`;
  }

  /** Sums the counts reported by every hub instance, ignoring instances that stopped reporting. */
  private async countViewers(matchId: string, localCount: number): Promise<number> {
    try {
      const key = this.presenceKey(matchId);
      await this.redis.hset(key, this.instanceId, `${localCount}:${Date.now()}`);
      await this.redis.pexpire(key, PRESENCE_TTL_MS * 3);
      const reports = Object.entries(await this.redis.hgetall(key));
      let total = 0;
      for (const [instance, report] of reports) {
        const [count, at] = report.split(':').map(Number) as [number, number];
        if (Date.now() - at < PRESENCE_TTL_MS) total += count;
        else await this.redis.hdel(key, instance);
      }
      return total;
    } catch {
      return localCount;
    }
  }
}
