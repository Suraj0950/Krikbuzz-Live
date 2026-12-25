import type { RequestHandler } from 'express';
import type { Metrics } from '../config/metrics';

export function createHttpMetrics(metrics: Metrics): RequestHandler {
  return (request, response, next) => {
    const stop = metrics.httpDuration.startTimer();
    response.on('finish', () => {
      // The route pattern, not the URL, keeps label cardinality bounded.
      const route = request.route ? `${request.baseUrl}${String((request.route as { path: unknown }).path)}` : 'unmatched';
      stop({ method: request.method, route, status: response.statusCode });
    });
    next();
  };
}
