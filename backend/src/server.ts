import mongoose from 'mongoose';
import { startApplication } from './application';
import { loadEnv } from './config/env';
import { createLogger } from './config/logger';
import { connectMongo } from './config/mongo';

const SHUTDOWN_TIMEOUT_MS = 15_000;

const env = loadEnv();
const logger = createLogger(env);

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled rejection');
  process.exit(1);
});

await connectMongo(env, logger);
const application = await startApplication(env, logger);

let isStopping = false;
async function shutdown(signal: string): Promise<void> {
  if (isStopping) return;
  isStopping = true;
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => {
    logger.error('Shutdown timed out');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
  await application.stop();
  await mongoose.disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
