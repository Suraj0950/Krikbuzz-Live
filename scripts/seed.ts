import { DEMO_MATCH_ID } from '@krikbuzz/shared';
import mongoose from 'mongoose';
import { loadEnv } from '../backend/src/config/env';
import { createLogger } from '../backend/src/config/logger';
import { connectMongo } from '../backend/src/config/mongo';
import { matchRepository } from '../backend/src/repositories/match.repository';
import { AuthService } from '../backend/src/services/auth.service';

// Creates indexes, the demo match and the admin account. Safe to run repeatedly.
const env = loadEnv();
const logger = createLogger(env);

await connectMongo(env, logger);
await matchRepository.ensure(DEMO_MATCH_ID, 'Krikbuzz Premier T20 - Live Demo');
if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
  await new AuthService(env).ensureAdmin();
  logger.info({ email: env.ADMIN_EMAIL }, 'Admin account is ready');
} else {
  logger.warn('ADMIN_EMAIL and ADMIN_PASSWORD are not both set; no admin account was created');
}
await mongoose.disconnect();
