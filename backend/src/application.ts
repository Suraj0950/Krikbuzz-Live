import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DEMO_MATCH_ID } from '@krikbuzz/shared';
import { AiClient } from './ai/aiClient';
import { createProvider, type LlmProvider } from './ai/provider';
import { createApp } from './app';
import type { Env, ServiceName } from './config/env';
import type { Logger } from './config/logger';
import { createMetrics } from './config/metrics';
import { createRedisClients, waitForRedis } from './config/redis';
import { createAuthController } from './controllers/auth.controller';
import { createFanController } from './controllers/fan.controller';
import { createHealthController } from './controllers/health.controller';
import { createMatchController } from './controllers/match.controller';
import { createPushController } from './controllers/push.controller';
import { EventBus } from './events/eventBus';
import { startMaintenanceJob } from './jobs/maintenance.job';
import { createAuthMiddleware } from './middlewares/auth.middleware';
import { CommentaryQueue } from './queues/deliveryQueue';
import { matchRepository } from './repositories/match.repository';
import { statisticsRepository } from './repositories/statistics.repository';
import { createApiRouter, createHealthRouter } from './routes/index';
import { AskService } from './services/ask.service';
import { AuthService } from './services/auth.service';
import { ChatService } from './services/chat.service';
import { CommentaryService } from './services/commentary.service';
import { DeliveryService } from './services/delivery.service';
import { InningsArchiveService } from './services/inningsArchive.service';
import { LeaderboardService } from './services/leaderboard.service';
import { MatchStatsService } from './services/matchStats.service';
import { ModerationService } from './services/moderation.service';
import { PredictionService } from './services/prediction.service';
import { PushService, type PushSender } from './services/push.service';
import { LeaderLock } from './simulator/leaderLock';
import { Simulator } from './simulator/simulator';
import { MatchHub } from './sockets/matchHub';
import { attachWebSocketServer } from './sockets/webSocketServer';
import { RateLimiter } from './utils/rateLimiter';
import { startCommentaryWorker } from './workers/commentary.worker';

const DEMO_MATCH_NAME = 'Krikbuzz Premier T20 - Live Demo';
/** Slack on top of the delivery interval before a silent leader is replaced. */
const LEASE_MARGIN_MS = 2000;
const MAINTENANCE_MS = 15_000;

/** Substitutes for external systems, used by tests. */
export interface Overrides {
  aiProvider?: LlmProvider | null;
  pushSender?: PushSender;
}

export interface Application {
  readonly server: Server;
  readonly port: number;
  readonly deliveries: DeliveryService;
  readonly predictions: PredictionService;
  readonly commentary: CommentaryService;
  stop(): Promise<void>;
}

/**
 * Composition root. Builds one instance with the roles listed in SERVICES; several can run in
 * one process, which is how the tests exercise a multi-instance deployment.
 * Expects MongoDB to be connected already.
 */
export async function startApplication(env: Env, logger: Logger, overrides: Overrides = {}): Promise<Application> {
  const runs = (service: ServiceName): boolean => env.SERVICES.includes(service);
  const metrics = createMetrics();
  const redis = createRedisClients(env, logger);
  const prefix = env.REDIS_PREFIX;
  const bus = new EventBus(redis.commands, redis.subscriber, prefix, logger);
  const limiter = new RateLimiter(redis.commands, prefix, logger);
  const aiProvider = overrides.aiProvider === undefined ? createProvider(env) : overrides.aiProvider;
  if (aiProvider) logger.info({ provider: aiProvider.name, model: aiProvider.model, scope: env.AI_SCOPE }, 'AI is on');
  else logger.warn('AI is off, so answers are computed. Set both AI_PROVIDER and AI_API_KEY to turn it on');
  const ai = new AiClient(
    aiProvider,
    limiter,
    metrics,
    logger,
    {
      timeoutMs: env.AI_TIMEOUT_MS,
      maxRequestsPerMinute: env.AI_MAX_REQUESTS_PER_MINUTE,
      questionsOnly: env.AI_SCOPE === 'questions',
    },
  );

  const auth = new AuthService(env);
  const deliveries = new DeliveryService(bus, metrics, logger);
  const leaderboard = new LeaderboardService(redis.commands, prefix);
  const predictions = new PredictionService(bus, leaderboard);
  const commentary = new CommentaryService(ai, bus);
  const archive = new InningsArchiveService(ai, bus);
  const push = new PushService(env, logger, overrides.pushSender);
  const commentaryQueue = new CommentaryQueue(redis.producer, prefix, logger);

  deliveries.onDelivery((ball) => commentaryQueue.add(ball));
  deliveries.onDelivery(async (_ball, state) => {
    const innings = state.innings.at(-1)!;
    if (innings.isComplete || innings.currentOver.deliveries === 0) await predictions.settleDue(state.matchId, state);
  });
  deliveries.onDelivery(async (_ball, state) => {
    if (!state.innings.at(-1)!.isComplete) return;
    for (const innings of await archive.archiveCompleted(state)) {
      const record = await statisticsRepository.findInnings(state.matchId, innings);
      if (record) await archive.summarise(record);
    }
  });
  deliveries.onDelivery(async (ball, state) => {
    if (ball.isWicket) await push.notifyWicket(ball, state);
  });

  if (!(await waitForRedis(redis.commands, 5000))) logger.warn('Starting without Redis; running in degraded mode');
  await matchRepository.ensure(DEMO_MATCH_ID, DEMO_MATCH_NAME);
  await auth.ensureAdmin();

  const app = createApp(env, logger, metrics, runs('api')
    ? createApiRouter({
        env,
        limiter,
        guard: createAuthMiddleware(auth),
        auth: createAuthController(auth, limiter),
        match: createMatchController(deliveries, commentary),
        fan: createFanController({
          predictions,
          leaderboard,
          chat: new ChatService(limiter, new ModerationService(ai), bus),
          ask: new AskService(new MatchStatsService(), ai),
        }),
        push: createPushController(push),
        health: createHealthController(redis.commands),
      })
    : createHealthRouter(createHealthController(redis.commands)));

  // Every role listens, so each container can be health-checked and scraped the same way.
  const server = createServer(app);
  server.keepAliveTimeout = 65_000;
  const hub = runs('ws') ? new MatchHub(bus, redis.commands, prefix, metrics, logger) : null;
  const sockets = hub && attachWebSocketServer(server, hub, env, metrics, logger);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.PORT, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const worker = runs('worker') ? startCommentaryWorker(redis.createBlocking(), prefix, commentary, logger) : null;
  const maintenance = runs('worker') ? startMaintenanceJob(MAINTENANCE_MS, commentary, archive, logger) : null;

  let simulator: Simulator | null = null;
  if (runs('simulator')) {
    // Finish whatever a previous run may have left half done before bowling again.
    const state = await matchRepository.loadState(DEMO_MATCH_ID);
    if (state) {
      await archive.archiveCompleted(state);
      await predictions.settleDue(DEMO_MATCH_ID, state);
    }
    const lock = new LeaderLock(redis.commands, `${prefix}:simulator:${DEMO_MATCH_ID}`, env.BALL_INTERVAL_MS + LEASE_MARGIN_MS);
    simulator = new Simulator(DEMO_MATCH_ID, env.BALL_INTERVAL_MS, deliveries, lock, logger);
    simulator.start();
  }

  const { port } = server.address() as AddressInfo;
  logger.info({ port, aiEnabled: ai.isEnabled, pushEnabled: push.publicKey !== null }, 'Krikbuzz Live is running');

  return {
    server,
    port,
    deliveries,
    predictions,
    commentary,
    /** Stops producing first, then drains consumers, then closes connections. */
    async stop() {
      await simulator?.stop();
      await sockets?.close();
      await hub?.close();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeIdleConnections();
      });
      await maintenance?.stop();
      // Without Redis there are no jobs to drain, and a graceful close would wait for it forever.
      await worker?.close(redis.commands.status !== 'ready');
      await commentaryQueue.close();
      await redis.close();
    },
  };
}
