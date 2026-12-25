import type { RequestHandler } from 'express';
import type { Redis } from 'ioredis';
import { isMongoReady } from '../config/mongo';

export function createHealthController(redis: Redis) {
  /** Liveness: the process can serve requests. Dependencies are deliberately not checked. */
  const live: RequestHandler = (_request, response) => {
    response.json({ status: 'ok' });
  };

  /** Readiness: MongoDB is required; without Redis the service is degraded but usable. */
  const ready: RequestHandler = (_request, response) => {
    const mongo = isMongoReady();
    const redisReady = redis.status === 'ready';
    response.status(mongo ? 200 : 503).json({
      status: !mongo ? 'unavailable' : redisReady ? 'ok' : 'degraded',
      dependencies: { mongodb: mongo ? 'up' : 'down', redis: redisReady ? 'up' : 'down' },
    });
  };

  return { live, ready };
}
