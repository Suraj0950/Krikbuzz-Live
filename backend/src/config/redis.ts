import { Redis, type RedisOptions } from 'ioredis';
import type { Env } from './env';
import type { Logger } from './logger';

export interface RedisClients {
  /** Commands fail fast during an outage so callers can take their fallback path. */
  commands: Redis;
  /** Dedicated connection: a Redis client in subscriber mode cannot run other commands. */
  subscriber: Redis;
  /** Queue producers fail fast as well; BullMQ asks for a connection of their own. */
  producer: Redis;
  /** BullMQ workers use blocking reads and require unlimited retries. */
  createBlocking(): Redis;
  close(): Promise<void>;
}

const retryStrategy = (attempt: number): number => Math.min(attempt * 200, 3000);

export function createRedisClients(env: Env, logger: Logger): RedisClients {
  const open: Redis[] = [];
  const create = (name: string, options: RedisOptions): Redis => {
    const client = new Redis(env.REDIS_URL, { retryStrategy, ...options });
    let lastMessage = '';
    client.on('error', (error: Error) => {
      if (error.message === lastMessage) return;
      lastMessage = error.message;
      logger.error({ client: name, err: error }, 'Redis connection error');
    });
    client.on('ready', () => {
      lastMessage = '';
      logger.info({ client: name }, 'Redis ready');
    });
    open.push(client);
    return client;
  };

  const failFast: RedisOptions = { maxRetriesPerRequest: 1, enableOfflineQueue: false };
  return {
    commands: create('commands', { ...failFast, commandTimeout: 2000 }),
    producer: create('producer', failFast),
    subscriber: create('subscriber', { maxRetriesPerRequest: null, autoResubscribe: true }),
    createBlocking: () => create('blocking', { maxRetriesPerRequest: null }),
    async close() {
      await Promise.all(
        open.map(async (client) => {
          // QUIT on a connection that is still retrying would wait for Redis to come back.
          if (client.status === 'ready') await client.quit().catch(() => undefined);
          client.disconnect();
        }),
      );
    },
  };
}

/** Resolves once the command connection is usable, or after the timeout: Redis is not a hard dependency. */
export async function waitForRedis(client: Redis, timeoutMs: number): Promise<boolean> {
  if (client.status === 'ready') return true;
  return new Promise((resolve) => {
    const finish = (ready: boolean) => {
      clearTimeout(timer);
      client.off('ready', onReady);
      resolve(ready);
    };
    const onReady = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    client.once('ready', onReady);
  });
}
