import { Router, type Request } from 'express';
import type { Env } from '../config/env';
import type { createAuthController } from '../controllers/auth.controller';
import type { createFanController } from '../controllers/fan.controller';
import type { createHealthController } from '../controllers/health.controller';
import type { createMatchController } from '../controllers/match.controller';
import type { createPushController } from '../controllers/push.controller';
import { maybeUser, type AuthMiddleware } from '../middlewares/auth.middleware';
import { createRateLimit } from '../middlewares/rateLimit.middleware';
import type { RateLimiter } from '../utils/rateLimiter';

export interface RouteDependencies {
  env: Env;
  limiter: RateLimiter;
  guard: AuthMiddleware;
  auth: ReturnType<typeof createAuthController>;
  match: ReturnType<typeof createMatchController>;
  fan: ReturnType<typeof createFanController>;
  push: ReturnType<typeof createPushController>;
  health: ReturnType<typeof createHealthController>;
}

const userOrIp = (request: Request): string => maybeUser(request)?.id ?? request.ip ?? 'unknown';

/** For processes that do not serve the API but still need probes. */
export function createHealthRouter(health: RouteDependencies['health']): Router {
  const router = Router();
  router.get('/health', health.live);
  router.get('/ready', health.ready);
  return router;
}

export function createApiRouter({ env, limiter, guard, auth, match, fan, push, health }: RouteDependencies): Router {
  const router = Router();
  const authLimit = createRateLimit(limiter, 'auth', env.AUTH_RATE_LIMIT_PER_MINUTE);
  const askLimit = createRateLimit(limiter, 'ask', env.ASK_RATE_LIMIT_PER_MINUTE, userOrIp);

  router.use(createHealthRouter(health));

  router.post('/auth/signup', authLimit, auth.signup);
  router.post('/auth/login', authLimit, auth.login);
  router.get('/auth/me', guard.requireAuth, auth.me);

  router.get('/push/key', push.key);
  router.post('/push/subscriptions', guard.requireAuth, push.subscribe);
  router.delete('/push/subscriptions', guard.requireAuth, push.unsubscribe);

  router.get('/matches', match.list);
  router.get('/matches/:id', match.get);

  const matchRouter = Router({ mergeParams: true });
  matchRouter.get('/balls', match.requireMatch, match.balls);
  matchRouter.get('/commentary', match.requireMatch, match.commentaryPage);
  matchRouter.get('/history', match.requireMatch, match.history);
  matchRouter.get('/fixtures/:fixture', match.requireMatch, match.fixture);
  matchRouter.post('/simulate', guard.requireAuth, guard.requireAdmin, match.requireMatch, match.simulate);
  matchRouter.post('/predictions', guard.requireAuth, match.requireMatch, fan.predict);
  matchRouter.get('/predictions/me', guard.requireAuth, match.requireMatch, fan.myPredictions);
  matchRouter.get('/leaderboard', guard.optionalAuth, match.requireMatch, fan.standings);
  matchRouter.get('/chat', match.requireMatch, fan.messages);
  matchRouter.post('/chat', guard.requireAuth, match.requireMatch, fan.postMessage);
  matchRouter.post('/ask', guard.optionalAuth, askLimit, match.requireMatch, fan.askTheMatch);
  // A conversation sends the whole scorecard to the AI provider, which is too costly to offer to visitors.
  matchRouter.post('/ask/stream', guard.requireAuth, askLimit, match.requireMatch, fan.chatAboutMatch);
  router.use('/matches/:id', matchRouter);

  return router;
}
