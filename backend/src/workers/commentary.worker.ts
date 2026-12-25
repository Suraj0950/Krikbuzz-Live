import type { Ball } from '@krikbuzz/shared';
import { Worker, type ConnectionOptions } from 'bullmq';
import type { Logger } from '../config/logger';
import { COMMENTARY_QUEUE } from '../queues/deliveryQueue';
import type { CommentaryService } from '../services/commentary.service';

export function startCommentaryWorker(connection: ConnectionOptions, prefix: string, commentary: CommentaryService, logger: Logger): Worker<Ball> {
  const worker = new Worker<Ball>(COMMENTARY_QUEUE, (job) => commentary.commentate(job.data), {
    connection,
    prefix: `${prefix}:queue`,
    concurrency: 4,
  });
  worker.on('failed', (job, error) => logger.warn({ err: error, seq: job?.data.seq }, 'Commentary job failed'));
  worker.on('error', () => undefined); // Connection errors are already logged by the client.
  return worker;
}
