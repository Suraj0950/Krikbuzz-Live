import { randomUUID } from 'node:crypto';
import type { Redis } from 'ioredis';

const RENEW = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('PEXPIRE', KEYS[1], ARGV[2]) end return 0`;
const RELEASE = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0`;

/**
 * Redis lease electing one simulator. The lease controls pace (one bowler at a time); it is not
 * trusted for correctness, because any lease can expire while its holder is paused. Duplicate
 * deliveries are made impossible by the unique (matchId, seq) index instead.
 */
export class LeaderLock {
  private readonly token = randomUUID();
  private leader = false;

  constructor(
    private readonly redis: Redis,
    private readonly key: string,
    private readonly ttlMs: number,
  ) {}

  /** Acquires or renews. During a Redis outage the incumbent keeps leading and nobody else can start. */
  async hold(): Promise<boolean> {
    try {
      const renewed = this.leader && (await this.redis.eval(RENEW, 1, this.key, this.token, this.ttlMs)) === 1;
      this.leader = renewed || (await this.redis.set(this.key, this.token, 'PX', this.ttlMs, 'NX')) === 'OK';
    } catch {
      // Keep the current role until Redis can answer again.
    }
    return this.leader;
  }

  async release(): Promise<void> {
    if (!this.leader) return;
    this.leader = false;
    await this.redis.eval(RELEASE, 1, this.key, this.token).catch(() => undefined);
  }
}
