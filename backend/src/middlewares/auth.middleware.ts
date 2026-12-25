import type { Request, RequestHandler } from 'express';
import type { AuthService, AuthUser } from '../services/auth.service';
import { errors } from '../utils/errors';

const users = new WeakMap<Request, AuthUser>();

function readToken(request: Request): string | null {
  const [scheme, token] = (request.headers.authorization ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

/** The authenticated user; throws 401 if the route forgot (or skipped) authentication. */
export function currentUser(request: Request): AuthUser {
  const user = users.get(request);
  if (!user) throw errors.unauthorized();
  return user;
}

export const maybeUser = (request: Request): AuthUser | null => users.get(request) ?? null;

export function createAuthMiddleware(auth: AuthService) {
  const requireAuth: RequestHandler = (request, _response, next) => {
    const token = readToken(request);
    if (!token) throw errors.unauthorized();
    users.set(request, auth.verifyToken(token));
    next();
  };

  /** For public routes that personalise their response. A bad token is still an error. */
  const optionalAuth: RequestHandler = (request, _response, next) => {
    const token = readToken(request);
    if (token) users.set(request, auth.verifyToken(token));
    next();
  };

  /** Reads the role from the database, so a demoted admin loses access before their token expires. */
  const requireAdmin: RequestHandler = async (request, _response, next) => {
    const user = await auth.getUser(currentUser(request).id);
    if (user.role !== 'admin') throw errors.forbidden();
    next();
  };

  return { requireAuth, optionalAuth, requireAdmin };
}

export type AuthMiddleware = ReturnType<typeof createAuthMiddleware>;
