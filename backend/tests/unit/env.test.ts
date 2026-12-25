import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';
import { pushSubscriptionSchema } from '../../src/validators/body.validators';

describe('loadEnv', () => {
  it('refuses to run in production without a strong secret', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
    expect(() => loadEnv({ NODE_ENV: 'production', JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(loadEnv({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) }).JWT_SECRET).toHaveLength(32);
  });

  it('never bowls slower than one ball every three seconds', () => {
    expect(loadEnv({}).BALL_INTERVAL_MS).toBeLessThanOrEqual(3000);
    expect(() => loadEnv({ BALL_INTERVAL_MS: '3001' })).toThrow(/BALL_INTERVAL_MS/);
  });

  it('parses service roles and rejects unknown ones', () => {
    expect(loadEnv({ SERVICES: 'api, ws' }).SERVICES).toEqual(['api', 'ws']);
    expect(() => loadEnv({ SERVICES: 'api,nope' })).toThrow(/SERVICES/);
  });

  it('treats blank optional values as unset', () => {
    expect(loadEnv({ AI_PROVIDER: '', AI_API_KEY: ' ', ADMIN_EMAIL: '' })).toMatchObject({ AI_PROVIDER: 'none', AI_API_KEY: undefined, ADMIN_EMAIL: undefined });
  });
});

describe('push endpoints', () => {
  const accepts = (endpoint: string) => pushSubscriptionSchema.safeParse({ endpoint, keys: { p256dh: 'a', auth: 'b' } }).success;
  it('only allows browser push services', () => {
    expect(accepts('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    for (const url of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://169.254.169.254/', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8443/x']) {
      expect(accepts(url), url).toBe(false);
    }
  });
});
