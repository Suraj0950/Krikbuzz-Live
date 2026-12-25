import type { Ball } from '@krikbuzz/shared';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Logger } from '../config/logger';

export const COMMENTARY_QUEUE = 'commentary';

/** Hands deliveries to the commentary workers. Best effort: the sweep covers anything lost here. */
export class CommentaryQueue {
  private readonly queue: Queue<Ball>;

  constructor(private readonly connection: Redis, prefix: string, private readonly logger: Logger) {
    this.queue = new Queue(COMMENTARY_QUEUE, {
      connection,
      prefix: `${prefix}:queue`,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 500 },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 200 },
      },
    });
    this.queue.on('error', () => undefined); // Connection errors are already logged by the client.
  }

  async add(ball: Ball): Promise<void> {
    // BullMQ would hold the call until Redis returns, piling up one promise per delivery.
    if (this.connection.status !== 'ready') return;
    try {
      // The job id makes enqueueing idempotent per delivery.
      await this.queue.add('commentate', ball, { jobId: `${ball.matchId}-${ball.seq}` });
    } catch (error) {
      this.logger.warn({ err: error, seq: ball.seq }, 'Could not queue commentary; the sweep will add it');
    }
  }

  async close(): Promise<void> {
    if (this.connection.status === 'ready') await this.queue.close();
  }
}
