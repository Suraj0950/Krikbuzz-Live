import type { LoginInput, PublicUser, Role, SignupInput } from '@krikbuzz/shared';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { Env } from '../config/env';
import { UserModel, type UserDoc } from '../models/user.model';
import { errors } from '../utils/errors';
import { isDuplicateKeyError } from '../utils/mongoErrors';

const claimsSchema = z.object({ sub: z.string(), name: z.string(), role: z.enum(['fan', 'admin']) });

export interface AuthUser {
  id: string;
  name: string;
  role: Role;
}

export interface Session {
  token: string;
  user: PublicUser;
}

const JWT_OPTIONS = { algorithm: 'HS256', issuer: 'krikbuzz-live' } as const;

const toPublic = (user: UserDoc): PublicUser => ({ id: user.id, name: user.name, email: user.email, role: user.role });

export class AuthService {
  private readonly decoyHash: Promise<string>;

  constructor(private readonly env: Env) {
    this.decoyHash = bcrypt.hash('no-such-user', env.BCRYPT_ROUNDS);
  }

  /** Always creates a fan: `SignupInput` has no role, so a client-supplied one is discarded. */
  async signup({ email, password, name }: SignupInput): Promise<Session> {
    const passwordHash = await bcrypt.hash(password, this.env.BCRYPT_ROUNDS);
    try {
      return this.createSession(await UserModel.create({ email, name, passwordHash, role: 'fan' }));
    } catch (error) {
      if (isDuplicateKeyError(error)) throw errors.conflict('EMAIL_TAKEN', 'An account with this email already exists');
      throw error;
    }
  }

  async login({ email, password }: LoginInput): Promise<Session> {
    const user = await UserModel.findOne({ email }).select('+passwordHash');
    // Compare against a decoy when the user is unknown so timing does not reveal registered emails.
    const matches = await bcrypt.compare(password, user?.passwordHash ?? (await this.decoyHash));
    if (!user || !matches) throw errors.unauthorized('Incorrect email or password');
    return this.createSession(user);
  }

  verifyToken(token: string): AuthUser {
    try {
      const { sub, name, role } = claimsSchema.parse(
        jwt.verify(token, this.env.JWT_SECRET, { algorithms: [JWT_OPTIONS.algorithm], issuer: JWT_OPTIONS.issuer }),
      );
      return { id: sub, name, role };
    } catch {
      throw errors.unauthorized('Your session is invalid or has expired');
    }
  }

  async getUser(id: string): Promise<PublicUser> {
    const user = await UserModel.findById(id);
    if (!user) throw errors.unauthorized('This account no longer exists');
    return toPublic(user);
  }

  /** Operator-controlled bootstrap; there is no HTTP route that can grant the admin role. */
  async ensureAdmin(): Promise<void> {
    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name } = this.env;
    if (!email || !password) return;
    const existing = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (existing?.role === 'admin' && (await bcrypt.compare(password, existing.passwordHash))) return;
    // Resetting the password matters: a stranger may have registered this email before it was configured.
    const passwordHash = await bcrypt.hash(password, this.env.BCRYPT_ROUNDS);
    await UserModel.updateOne({ email: email.toLowerCase() }, { $set: { role: 'admin', passwordHash, name } }, { upsert: true });
  }

  private createSession(user: UserDoc): Session {
    const token = jwt.sign({ name: user.name, role: user.role }, this.env.JWT_SECRET, {
      ...JWT_OPTIONS,
      subject: user.id,
      expiresIn: this.env.JWT_EXPIRES_IN_SECONDS,
    });
    return { token, user: toPublic(user) };
  }
}
