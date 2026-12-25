import type { ApiErrorBody } from '@krikbuzz/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from '../config/logger';
import { AppError, errors } from '../utils/errors';

export const notFoundHandler: RequestHandler = () => {
  throw errors.notFound('Route');
};

/** body-parser and similar libraries flag client mistakes with a 4xx `status`. */
function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  const { status, type } = (error ?? {}) as { status?: number; type?: string };
  if (type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  if (type === 'entity.too.large') return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  return status && status >= 400 && status < 500 ? new AppError(status, 'BAD_REQUEST', 'The request could not be processed') : null;
}

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, request, response, next) => {
    if (response.headersSent) return next(error);
    const known = toAppError(error);
    if (!known) logger.error({ err: error, method: request.method, path: request.path }, 'Unhandled request error');
    const { status, code, message, details, headers } =
      known ?? new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on our side');
    if (headers) response.set(headers);
    const body: ApiErrorBody = { error: { code, message, ...(details !== undefined && { details }) } };
    response.status(status).json(body);
  };
}
