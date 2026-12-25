import { loginSchema, signupSchema } from '@krikbuzz/shared';
import type { RequestHandler } from 'express';
import { currentUser } from '../middlewares/auth.middleware';
import type { AuthService } from '../services/auth.service';
import { errors } from '../utils/errors';
import type { RateLimiter } from '../utils/rateLimiter';
import { parse } from '../validators/parse';

const LOGIN_ATTEMPTS = { max: 10, windowMs: 60_000 };

export function createAuthController(auth: AuthService, limiter: RateLimiter) {
  const signup: RequestHandler = async (request, response) => {
    response.status(201).json(await auth.signup(parse(signupSchema, request.body)));
  };

  const login: RequestHandler = async (request, response) => {
    const credentials = parse(loginSchema, request.body);
    // Per account as well as per IP, so guesses spread over many addresses are slowed too.
    const limit = await limiter.hit('login', credentials.email, LOGIN_ATTEMPTS);
    if (!limit.allowed) throw errors.rateLimited(limit.retryAfterMs, 'Too many login attempts for this account');
    response.json(await auth.login(credentials));
  };

  const me: RequestHandler = async (request, response) => {
    response.json({ user: await auth.getUser(currentUser(request).id) });
  };

  return { signup, login, me };
}
