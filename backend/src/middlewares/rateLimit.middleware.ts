import type { Request, RequestHandler } from 'express';
import { errors } from '../utils/errors';
import type { RateLimiter } from '../utils/rateLimiter';

export function createRateLimit(
  limiter: RateLimiter,
  bucket: string,
  maxPerMinute: number,
  subjectOf: (request: Request) => string = (request) => request.ip ?? 'unknown',
): RequestHandler {
  return async (request, _response, next) => {
    const result = await limiter.hit(bucket, subjectOf(request), { max: maxPerMinute, windowMs: 60_000 });
    if (!result.allowed) throw errors.rateLimited(result.retryAfterMs);
    next();
  };
}
