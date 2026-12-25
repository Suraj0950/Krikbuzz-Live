import type { Redis } from 'ioredis';
import type { Logger } from '../config/logger';

export interface RateLimitRule {
  max: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
}

/**
 * Sliding-window log in one atomic script, using the Redis clock so every instance agrees.
 * Rejected attempts are not recorded: a client that waits out the window always gets through.
 */
const SLIDING_WINDOW = `
local now = redis.call('TIME')
local ms = now[1] * 1000 + math.floor(now[2] / 1000)
local window = tonumber(ARGV[1])
local max = tonumber(ARGV[2])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ms - window)
if redis.call('ZCARD', KEYS[1]) >= max then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {0, tonumber(oldest[2]) + window - ms}
end
redis.call('ZADD', KEYS[1], ms, ms .. '-' .. now[2] .. '-' .. redis.call('ZCARD', KEYS[1]))
redis.call('PEXPIRE', KEYS[1], window)
return {1, 0}
`;

export class RateLimiter {
  private readonly local = new Map<string, number[]>();

  constructor(
    private readonly redis: Redis,
    private readonly prefix: string,
    private readonly logger: Logger,
  ) {}

  async hit(bucket: string, subject: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const key = `${this.prefix}:rl:${bucket}:${subject}`;
    try {
      const [allowed, retryAfterMs] = (await this.redis.eval(SLIDING_WINDOW, 1, key, rule.windowMs, rule.max)) as [number, number];
      return { allowed: allowed === 1, retryAfterMs };
    } catch (error) {
      this.logger.warn({ err: error, bucket }, 'Rate limiter falling back to per-instance memory');
      return this.hitLocal(key, rule);
    }
  }

  /** Per-instance limits during a Redis outage: weaker than distributed, but never unlimited. */
  private hitLocal(key: string, { max, windowMs }: RateLimitRule): RateLimitResult {
    const now = Date.now();
    if (this.local.size > 10_000) this.local.clear();
    const hits = (this.local.get(key) ?? []).filter((at) => at > now - windowMs);
    if (hits.length >= max) return { allowed: false, retryAfterMs: hits[0]! + windowMs - now };
    this.local.set(key, [...hits, now]);
    return { allowed: true, retryAfterMs: 0 };
  }
}
