import type { Ball, ServerFrame } from '@krikbuzz/shared';
import { WS_URL } from '@/constants/config';

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface MatchSocketHandlers {
  /** Balls in sequence order. `isReplay` is true for catch-up deliveries, which should not be animated. */
  onBalls(balls: Ball[], isReplay: boolean): void;
  onFrame(frame: Exclude<ServerFrame, { type: 'ball' }>): void;
  onStatus(status: ConnectionStatus): void;
}

const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 30_000;
/** The server sends a heartbeat every six seconds, so this much silence means a dead connection. */
const SILENCE_MS = 20_000;
const FLUSH_MS = 30;

/** Exponential backoff with jitter, so a restarted server is not hit by every fan at once. */
export function reconnectDelay(attempt: number, random: () => number = Math.random): number {
  const ceiling = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** attempt);
  return ceiling / 2 + random() * (ceiling / 2);
}

/** Keeps one live connection to a match, resuming from the last received sequence after any drop. */
export class MatchSocket {
  private socket: WebSocket | null = null;
  private attempt = 0;
  private isSynced = false;
  private isStopped = false;
  private pending: Ball[] = [];
  private flushTimer: number | undefined;
  private retryTimer: number | undefined;
  private silenceTimer: number | undefined;

  constructor(
    private readonly matchId: string,
    private lastSeq: number,
    private readonly handlers: MatchSocketHandlers,
  ) {
    window.addEventListener('online', this.reconnectNow);
    window.addEventListener('offline', this.handleOffline);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.connect();
  }

  stop(): void {
    this.isStopped = true;
    window.removeEventListener('online', this.reconnectNow);
    window.removeEventListener('offline', this.handleOffline);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    [this.flushTimer, this.retryTimer, this.silenceTimer].forEach((timer) => window.clearTimeout(timer));
    this.detach();
  }

  private connect(): void {
    window.clearTimeout(this.retryTimer);
    this.detach();
    this.isSynced = false;
    this.handlers.onStatus(!navigator.onLine ? 'offline' : this.attempt === 0 ? 'connecting' : 'reconnecting');

    const query = new URLSearchParams({ matchId: this.matchId, since: String(this.lastSeq) });
    const socket = new WebSocket(`${WS_URL}?${query}`);
    this.socket = socket;
    socket.onmessage = (event: MessageEvent<string>) => this.receive(JSON.parse(event.data) as ServerFrame);
    socket.onclose = () => this.scheduleReconnect();
    this.watchForSilence();
  }

  /** Abandons the current socket; anything it still emits is ignored. */
  private detach(): void {
    if (!this.socket) return;
    this.socket.onmessage = null;
    this.socket.onclose = null;
    this.socket.close();
    this.socket = null;
  }

  private receive(frame: ServerFrame): void {
    this.watchForSilence();
    if (frame.type === 'ball') {
      if (frame.seq <= this.lastSeq) return;
      // The server never sends a gap; if one appears, resume from the last good ball instead of guessing.
      if (frame.seq !== this.lastSeq + 1) return this.scheduleReconnect();
      this.lastSeq = frame.seq;
      this.pending.push(frame.data);
      this.flushTimer ??= window.setTimeout(() => this.flush(!this.isSynced), FLUSH_MS);
      return;
    }
    // Whatever this frame refers to must be applied after the balls that came before it.
    this.flush(!this.isSynced);
    if (frame.type === 'synced') {
      this.isSynced = true;
      this.attempt = 0;
      this.handlers.onStatus('live');
    }
    this.handlers.onFrame(frame);
  }

  /** Groups a burst of replayed balls into one state update. */
  private flush(isReplay: boolean): void {
    window.clearTimeout(this.flushTimer);
    this.flushTimer = undefined;
    if (this.pending.length === 0) return;
    const balls = this.pending;
    this.pending = [];
    this.handlers.onBalls(balls, isReplay);
  }

  private scheduleReconnect(): void {
    if (this.isStopped) return;
    this.detach();
    window.clearTimeout(this.silenceTimer);
    window.clearTimeout(this.retryTimer);
    this.handlers.onStatus(navigator.onLine ? 'reconnecting' : 'offline');
    this.retryTimer = window.setTimeout(() => this.connect(), reconnectDelay(this.attempt));
    this.attempt += 1;
  }

  private watchForSilence(): void {
    window.clearTimeout(this.silenceTimer);
    this.silenceTimer = window.setTimeout(() => this.scheduleReconnect(), SILENCE_MS);
  }

  private readonly reconnectNow = (): void => {
    this.attempt = Math.max(1, this.attempt);
    this.connect();
  };

  private readonly handleOffline = (): void => {
    this.detach();
    this.handlers.onStatus('offline');
  };

  private readonly handleVisibility = (): void => {
    if (document.visibilityState === 'visible' && !this.socket) this.reconnectNow();
  };
}
