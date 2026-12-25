import type { ServerFrame } from '@krikbuzz/shared';
import type { Redis } from 'ioredis';
import type { Logger } from '../config/logger';

export type FrameHandler = (frame: ServerFrame, raw: string) => void;

/**
 * Cross-instance fan-out over Redis Pub/Sub, one channel per match. The published payload is
 * the exact text sent to browsers, so hubs forward it without re-serialising.
 *
 * Pub/Sub is at-most-once. Nothing relies on it for correctness: hubs repair any lost ball
 * from MongoDB using sequence numbers.
 */
export class EventBus {
  private readonly handlers = new Map<string, Set<FrameHandler>>();

  constructor(
    private readonly publisher: Redis,
    private readonly subscriber: Redis,
    private readonly prefix: string,
    private readonly logger: Logger,
  ) {
    subscriber.on('message', (channel: string, raw: string) => this.dispatch(channel, raw));
  }

  /** Never throws: a broadcast failure must not fail the write that preceded it. */
  async publish(frame: ServerFrame): Promise<void> {
    try {
      await this.publisher.publish(this.channel(frame.matchId), JSON.stringify(frame));
    } catch (error) {
      this.logger.warn({ err: error, type: frame.type }, 'Publish failed; hubs will recover balls from MongoDB');
    }
  }

  /** Resolves after Redis acknowledged the subscription: every later publish will be seen. */
  async subscribe(matchId: string, handler: FrameHandler): Promise<() => Promise<void>> {
    const channel = this.channel(matchId);
    const handlers = this.handlers.get(channel) ?? new Set();
    handlers.add(handler);
    this.handlers.set(channel, handlers);
    await this.subscriber.subscribe(channel);
    return async () => {
      handlers.delete(handler);
      if (handlers.size > 0) return;
      this.handlers.delete(channel);
      await this.subscriber.unsubscribe(channel).catch(() => undefined);
    };
  }

  private channel(matchId: string): string {
    return `${this.prefix}:match:${matchId}`;
  }

  private dispatch(channel: string, raw: string): void {
    const handlers = this.handlers.get(channel);
    if (!handlers) return;
    try {
      const frame = JSON.parse(raw) as ServerFrame;
      for (const handler of handlers) handler(frame, raw);
    } catch (error) {
      this.logger.error({ err: error, channel }, 'Discarded malformed event');
    }
  }
}
