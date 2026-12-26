import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const SERVICES = ['api', 'ws', 'simulator', 'worker'] as const;
export type ServiceName = (typeof SERVICES)[number];

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const csv = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Which roles this process plays; lets one image scale as separate deployments. */
  SERVICES: z.string().default(SERVICES.join(',')).transform(csv).pipe(z.array(z.enum(SERVICES)).min(1)),

  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27018/krikbuzz'),
  MONGODB_POOL_SIZE: z.coerce.number().int().min(1).default(20),
  REDIS_URL: z.string().default('redis://127.0.0.1:6380'),
  REDIS_PREFIX: z.string().default('krik'),

  JWT_SECRET: optionalText,
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().min(60).default(86_400),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),
  FRONTEND_URL: z.string().default('http://localhost:5173,http://localhost:8080').transform(csv),
  /** Reverse proxies in front of the API; needed for correct client IPs in rate limiting. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),

  ADMIN_EMAIL: optionalText,
  ADMIN_PASSWORD: optionalText,
  ADMIN_NAME: z.string().default('Match Admin'),

  BALL_INTERVAL_MS: z.coerce.number().int().min(20).max(3000).default(2500),

  AI_PROVIDER: z.enum(['none', 'claude', 'gemini', 'groq', 'openrouter']).or(z.literal('').transform(() => 'none' as const)).default('none'),
  AI_API_KEY: optionalText,
  AI_MODEL: optionalText,
  AI_BASE_URL: optionalText,
  /** Commentary runs on every ball, all day. `questions` keeps AI to what fans ask, which costs far less. */
  AI_SCOPE: z.enum(['questions', 'all']).or(z.literal('').transform(() => 'all' as const)).default('all'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(100).default(4000),
  AI_MAX_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).default(60),

  VAPID_PUBLIC_KEY: optionalText,
  VAPID_PRIVATE_KEY: optionalText,
  VAPID_SUBJECT: optionalText,

  /** Bearer token for GET /metrics. In production the endpoint does not exist without it. */
  METRICS_TOKEN: optionalText,

  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(120),
  ASK_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(20),
  WS_MAX_CONNECTIONS_PER_IP: z.coerce.number().int().min(1).default(500),
});

export type Env = Omit<z.infer<typeof envSchema>, 'JWT_SECRET'> & { JWT_SECRET: string };

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
  const env = parsed.data;

  if (env.NODE_ENV === 'production' && (env.JWT_SECRET?.length ?? 0) < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production');
  }
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters');
  }
  // Without a configured secret, development sessions simply end when the process restarts.
  return { ...env, JWT_SECRET: env.JWT_SECRET ?? randomBytes(48).toString('hex') };
}
