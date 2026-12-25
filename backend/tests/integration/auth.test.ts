import { beforeAll, describe, expect, it } from 'vitest';
import type { Application } from '../../src/application';
import { UserModel } from '../../src/models/user.model';
import { ADMIN, adminAuth, api, signUp, useTestEnvironment } from '../helpers/testApp';

const environment = useTestEnvironment();
let app: Application;
beforeAll(async () => {
  app = await environment.start();
});

const fan = { email: 'fan@example.com', password: 'password123', name: 'Suryaveer' };

describe('signup', () => {
  it('creates a fan and returns a token', async () => {
    const response = await api(app).post('/api/auth/signup').send(fan);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      token: expect.any(String) as string,
      user: { id: expect.any(String) as string, name: 'Suryaveer', email: 'fan@example.com', role: 'fan' },
    });
    const stored = await UserModel.findOne({ email: fan.email }).select('+passwordHash');
    expect(stored!.passwordHash).toMatch(/^\$2b\$/);
  });

  it('ignores a role supplied by the client', async () => {
    const response = await api(app).post('/api/auth/signup').send({ ...fan, email: 'sneaky@example.com', role: 'admin' });
    expect((response.body as { user: { role: string } }).user.role).toBe('fan');
  });

  it('rejects a duplicate email in any letter case', async () => {
    const response = await api(app).post('/api/auth/signup').send({ ...fan, email: 'FAN@Example.com' });
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ error: { code: 'EMAIL_TAKEN' } });
  });

  it('lets only one of several simultaneous signups win', async () => {
    const attempts = await Promise.all(Array.from({ length: 6 }, () => api(app).post('/api/auth/signup').send({ ...fan, email: 'race@example.com' })));
    expect(attempts.map((response) => response.status).sort()).toEqual([201, 409, 409, 409, 409, 409]);
  });

  it.each([
    ['email', { ...fan, email: 'nope' }],
    ['password', { ...fan, email: 'a@b.co', password: 'short' }],
    ['name', { ...fan, email: 'a@b.co', name: 'A' }],
    ['email', { ...fan, email: { $gt: '' } }],
  ])('validates %s', async (path, body) => {
    const response = await api(app).post('/api/auth/signup').send(body);
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ path }] } });
  });
});

describe('login', () => {
  it('accepts correct credentials', async () => {
    const response = await api(app).post('/api/auth/login').send({ email: fan.email, password: fan.password });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ token: expect.any(String) as string, user: { email: fan.email, role: 'fan' } });
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await api(app).post('/api/auth/login').send({ email: fan.email, password: 'wrong-password' });
    const unknown = await api(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'wrong-password' });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('slows down password guessing', async () => {
    const attempts = [];
    for (let i = 0; i < 11; i += 1) attempts.push(await api(app).post('/api/auth/login').send({ email: 'victim@example.com', password: 'guess' }));
    expect(attempts.at(-1)!.status).toBe(429);
    expect(Number(attempts.at(-1)!.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('authorization', () => {
  it.each([
    ['post', '/api/matches/demo/predictions'], ['post', '/api/matches/demo/chat'],
    ['post', '/api/matches/demo/simulate'], ['get', '/api/auth/me'], ['get', '/api/matches/demo/predictions/me'],
  ] as const)('requires a token: %s %s', async (method, path) => {
    expect((await api(app)[method](path)).status).toBe(401);
    expect((await api(app)[method](path).set('Authorization', 'Bearer forged.token.here')).status).toBe(401);
  });

  it('only lets admins simulate', async () => {
    const { auth } = await signUp(app);
    const denied = await api(app).post('/api/matches/demo/simulate').set(auth);
    expect(denied.status).toBe(403);
    const allowed = await api(app).post('/api/matches/demo/simulate').set(await adminAuth(app)).send({ count: 2, outcome: 'six' });
    expect(allowed.status).toBe(200);
    expect(allowed.body).toMatchObject({ balls: [{ runs: 6 }, { runs: 6 }], lastSeq: 2 });
  });

  it('revokes admin access immediately when the role is removed', async () => {
    const auth = await adminAuth(app);
    await UserModel.updateOne({ email: ADMIN.email }, { role: 'fan' });
    expect((await api(app).post('/api/matches/demo/simulate').set(auth)).status).toBe(403);
    await UserModel.updateOne({ email: ADMIN.email }, { role: 'admin' });
  });
});

describe('HTTP basics', () => {
  it('reports health', async () => {
    expect((await api(app).get('/api/health')).body).toEqual({ status: 'ok' });
    expect((await api(app).get('/api/ready')).body).toEqual({ status: 'ok', dependencies: { mongodb: 'up', redis: 'up' } });
  });

  it('hides metrics in production unless the token matches', async () => {
    expect((await api(app).get('/metrics')).status).toBe(200);
    const production = await environment.start({ NODE_ENV: 'production', METRICS_TOKEN: 'metrics-secret' });
    expect((await api(production).get('/metrics')).status).toBe(404);
    const allowed = await api(production).get('/metrics').set('Authorization', 'Bearer metrics-secret');
    expect(allowed.text).toContain('krik_ws_connections');
    await environment.stop(production);
  });

  it('returns structured errors for bad JSON, unknown routes and unknown matches', async () => {
    const malformed = await api(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect([malformed.status, (malformed.body as { error: { code: string } }).error.code]).toEqual([400, 'INVALID_JSON']);
    expect((await api(app).get('/api/nope')).body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect((await api(app).get('/api/matches/nope/balls')).status).toBe(404);
  });
});
