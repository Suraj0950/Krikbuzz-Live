import { WS_CLOSE, type Ball } from '@krikbuzz/shared';

/** The part of a WebSocket this class needs; lets the algorithm be tested without a network. */
export interface FrameSink {
  readonly bufferedAmount: number;
  readonly isOpen: boolean;
  send(raw: string): void;
  close(code: number, reason: string): void;
}

export interface BallSource {
  findRange(matchId: string, after: number, upTo: number, limit: number): Promise<Ball[]>;
}

export const ballFrame = (ball: Ball): string =>
  JSON.stringify({ type: 'ball', matchId: ball.matchId, seq: ball.seq, data: ball });

const REPLAY_PAGE = 500;
const REPLAY_HIGH_WATER_BYTES = 512 * 1024;
const MAX_BACKLOG_BYTES = 4 * 1024 * 1024;
const REPLAY_STALL_MS = 30_000;

/**
 * Delivers one match's balls to one client exactly once, in order, with no gaps.
 *
 * Two phases. While `syncing`, live balls are buffered and history is read from MongoDB; while
 * `live`, a ball that is exactly lastSeq + 1 is forwarded immediately. Anything else is either
 * a duplicate (dropped) or a gap (back to `syncing`). The invariant is that `deliver` is the
 * only place a ball is sent, and it only ever advances lastSeq by one.
 */
export class FanConnection {
  private phase: 'syncing' | 'live' = 'syncing';
  private readonly buffer = new Map<number, string>();

  constructor(
    readonly matchId: string,
    private readonly sink: FrameSink,
    private readonly source: BallSource,
    private lastSeq: number,
    private readonly onGap: () => void = () => undefined,
  ) {}

  get lastDeliveredSeq(): number {
    return this.lastSeq;
  }

  get isLive(): boolean {
    return this.phase === 'live';
  }

  /** Used once, before the first sync, when the client has no usable position of its own. */
  startFrom(seq: number): void {
    this.lastSeq = seq;
  }

  /** A ball arrived from the live stream. Synchronous, so arrival order is preserved. */
  onLiveBall(seq: number, raw: string): void {
    if (seq <= this.lastSeq) return;
    if (this.phase === 'live' && seq === this.lastSeq + 1) {
      this.deliver(seq, raw);
      return;
    }
    this.buffer.set(seq, raw);
    if (this.phase === 'live') {
      this.onGap();
      void this.syncTo(seq - 1);
    }
  }

  /** The database is ahead of this client, e.g. because Pub/Sub lost the most recent ball. */
  catchUp(latestSeq: number): void {
    if (this.phase !== 'live' || latestSeq <= this.lastSeq) return;
    this.onGap();
    void this.syncTo(latestSeq);
  }

  sendRaw(raw: string): void {
    if (!this.sink.isOpen) return;
    // A client this far behind is not reading. Drop it: it reconnects with `since` and loses nothing.
    if (this.sink.bufferedAmount > MAX_BACKLOG_BYTES) {
      this.sink.close(WS_CLOSE.slowConsumer, 'Client is too slow');
      return;
    }
    this.sink.send(raw);
  }

  /** Replays history up to `targetSeq`, then drains the buffer and goes live. */
  async syncTo(targetSeq: number): Promise<void> {
    this.phase = 'syncing';
    try {
      await this.replay(targetSeq);
      for (;;) {
        const next = this.takeOldestBuffered();
        if (next === null) break;
        const [seq, raw] = next;
        if (seq <= this.lastSeq) continue;
        if (seq > this.lastSeq + 1) await this.replay(seq - 1);
        this.deliver(seq, raw);
      }
      // No await between finding the buffer empty and going live, so no ball can slip between.
      this.phase = 'live';
    } catch {
      this.buffer.clear();
      this.sink.close(1011, 'Replay failed');
    }
  }

  private takeOldestBuffered(): [number, string] | null {
    if (this.buffer.size === 0) return null;
    const seq = Math.min(...this.buffer.keys());
    const raw = this.buffer.get(seq)!;
    this.buffer.delete(seq);
    return [seq, raw];
  }

  private async replay(targetSeq: number): Promise<void> {
    while (this.lastSeq < targetSeq && this.sink.isOpen) {
      const page = await this.source.findRange(this.matchId, this.lastSeq, targetSeq, REPLAY_PAGE);
      if (page.length === 0) throw new Error(`Ball ${this.lastSeq + 1} is missing from storage`);
      for (const ball of page) this.deliver(ball.seq, ballFrame(ball));
      await this.drained();
    }
  }

  private deliver(seq: number, raw: string): void {
    if (seq !== this.lastSeq + 1) throw new Error(`Refusing to deliver ${seq} after ${this.lastSeq}`);
    this.lastSeq = seq;
    this.sendRaw(raw);
  }

  /** Paces long replays to the client's actual download speed. */
  private async drained(): Promise<void> {
    const deadline = Date.now() + REPLAY_STALL_MS;
    while (this.sink.isOpen && this.sink.bufferedAmount > REPLAY_HIGH_WATER_BYTES) {
      if (Date.now() > deadline) throw new Error('Client stopped reading during replay');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
}
