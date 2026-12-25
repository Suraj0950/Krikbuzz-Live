import mongoose from 'mongoose';
import type { Env } from './env';
import type { Logger } from './logger';

export async function connectMongo(env: Env, logger: Logger): Promise<void> {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: env.MONGODB_POOL_SIZE,
    serverSelectionTimeoutMS: 10_000,
  });
  // The unique indexes enforce correctness (sequence, predictions), so serve nothing without them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export const isMongoReady = (): boolean => mongoose.connection.readyState === mongoose.ConnectionStates.connected;
