/** An expected failure with a stable machine-readable code that is safe to show to clients. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errors = {
  validation: (details: unknown) => new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details),
  unauthorized: (message = 'Authentication required') => new AppError(401, 'UNAUTHORIZED', message),
  forbidden: () => new AppError(403, 'FORBIDDEN', 'You do not have permission to do that'),
  notFound: (what: string) => new AppError(404, 'NOT_FOUND', `${what} not found`),
  conflict: (code: string, message: string) => new AppError(409, code, message),
  rateLimited: (retryAfterMs: number, message = 'Too many requests, please slow down') => {
    const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
    return new AppError(429, 'RATE_LIMITED', message, { retryAfterSeconds: seconds }, { 'Retry-After': String(seconds) });
  },
};
