import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Env } from './config/env';
import type { Logger } from './config/logger';
import type { Metrics } from './config/metrics';
import { createErrorHandler, notFoundHandler } from './middlewares/error.middleware';
import { createHttpMetrics } from './middlewares/observability.middleware';
import { errors } from './utils/errors';

export function createApp(env: Env, logger: Logger, metrics: Metrics, api: Router): Express {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  app.disable('etag');

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (request) => request.url === '/api/health' || request.url === '/metrics' },
      customLogLevel: (_request, response, error) => (error || response.statusCode >= 500 ? 'error' : 'debug'),
      serializers: { req: ({ id, method, url }: { id: unknown; method: string; url: string }) => ({ id, method, url }) },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_URL, methods: ['GET', 'POST', 'DELETE'], maxAge: 86_400 }));
  app.use(createHttpMetrics(metrics));

  app.get('/metrics', async (request, response) => {
    const isAllowed = env.METRICS_TOKEN ? request.get('authorization') === `Bearer ${env.METRICS_TOKEN}` : env.NODE_ENV !== 'production';
    if (!isAllowed) throw errors.notFound('Route');
    response.type(metrics.registry.contentType).send(await metrics.registry.metrics());
  });

  app.use('/api', express.json({ limit: '10kb' }), (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, api);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
