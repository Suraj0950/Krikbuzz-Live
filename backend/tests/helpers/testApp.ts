import { randomUUID } from 'node:crypto';
import { DEMO_MATCH_ID, type Role } from '@krikbuzz/shared';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll } from 'vitest';
import { startApplication, type Application, type Overrides } from '../../src/application';
import { loadEnv } from '../../src/config/env';
import { connectMongo } from '../../src/config/mongo';
import { createRedisClients, waitForRedis } from '../../src/config/redis';
import { silentLogger } from './logger';

const MONGO = process.env.TEST_MONGODB_URL ?? 'mongodb://127.0.0.1:27018';
const REDIS = process.env.TEST_REDIS_URL ?? 'redis://127.0.0.1:6380';

export const ADMIN = { email: 'admin@test.local', password: 'admin-password-1' };

/** An isolated database and Redis namespace for one test file, shared by any number of instances. */
export function useTestEnvironment() {
  const id = randomUUID().slice(0, 8);
  const running: Application[] = [];
  const baseEnv = {
    NODE_ENV: 'test',
    PORT: '0',
    LOG_LEVEL: 'silent',
    MONGODB_URI: `${MONGO}/krik_test_${id}`,
    REDIS_URL: REDIS,
    REDIS_PREFIX: `krik-test-${id}`,
    JWT_SECRET: 'test-secret-test-secret-test-secret',
    BCRYPT_ROUNDS: '4',
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    SERVICES: 'api,ws',
    AUTH_RATE_LIMIT_PER_MINUTE: '10000',
  };

  beforeAll(async () => {
    await connectMongo(loadEnv(baseEnv), silentLogger);
  });

  afterAll(async () => {
    await Promise.all(running.map((app) => app.stop()));
    const redis = createRedisClients(loadEnv(baseEnv), silentLogger);
    await waitForRedis(redis.commands, 2000);
    const keys = await redis.commands.keys(`krik-test-${id}*`);
    if (keys.length > 0) await redis.commands.del(...keys);
    await redis.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  return {
    async start(env: Record<string, string> = {}, overrides: Overrides = {}): Promise<Application> {
      const app = await startApplication(loadEnv({ ...baseEnv, ...env }), silentLogger, overrides);
      running.push(app);
      return app;
    },
    async stop(app: Application): Promise<void> {
      running.splice(running.indexOf(app), 1);
      await app.stop();
    },
  };
}

export const api = (app: Application) => request(app.server);

export async function signUp(app: Application, name = 'Test Fan') {
  const response = await api(app).post('/api/auth/signup').send({ email: `${randomUUID()}@test.local`, password: 'password123', name });
  const { token, user } = response.body as { token: string; user: { id: string; name: string; role: Role } };
  return { token, user, auth: { Authorization: `Bearer ${token}` } };
}

export async function adminAuth(app: Application) {
  const response = await api(app).post('/api/auth/login').send(ADMIN);
  return { Authorization: `Bearer ${(response.body as { token: string }).token}` };
}

export async function bowlMany(app: Application, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) await app.deliveries.bowl(DEMO_MATCH_ID);
}
