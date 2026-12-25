import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Application } from '../../src/application';
import { PushSubscriptionModel } from '../../src/models/pushSubscription.model';
import type { PushSender } from '../../src/services/push.service';
import { api, signUp, useTestEnvironment } from '../helpers/testApp';

const environment = useTestEnvironment();
const send = vi.fn<PushSender>();
let app: Application;
beforeAll(async () => {
  app = await environment.start({ VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', VAPID_SUBJECT: 'mailto:a@b.co' }, { pushSender: send });
});

const subscription = (id: string) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${id}`, keys: { p256dh: 'key', auth: 'auth' } });

describe('wicket notifications', () => {
  it('notifies subscribers of wickets only, and forgets expired subscriptions', async () => {
    const { auth } = await signUp(app);
    for (const id of ['active', 'expired', 'active']) {
      expect((await api(app).post('/api/push/subscriptions').set(auth).send(subscription(id))).status).toBe(204);
    }
    send.mockImplementation(({ endpoint }) => (endpoint.endsWith('expired') ? Promise.reject(Object.assign(new Error('gone'), { statusCode: 410 })) : Promise.resolve()));

    await app.deliveries.bowl('demo', 'four');
    const ball = await app.deliveries.bowl('demo', 'wicket');
    await expect.poll(() => PushSubscriptionModel.countDocuments()).toBe(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(JSON.parse(send.mock.calls[0]![1])).toMatchObject({ title: `Wicket! ${ball.dismissedPlayer} is out`, url: '/match/demo' });

    expect((await api(app).delete('/api/push/subscriptions').set(auth).send({ endpoint: subscription('active').endpoint })).status).toBe(204);
    expect(await PushSubscriptionModel.countDocuments()).toBe(0);
  });

  it('requires login and refuses endpoints that are not push services', async () => {
    expect((await api(app).post('/api/push/subscriptions').send(subscription('x'))).status).toBe(401);
    const { auth } = await signUp(app);
    const internal = { ...subscription('x'), endpoint: 'https://169.254.169.254/latest' };
    expect((await api(app).post('/api/push/subscriptions').set(auth).send(internal)).status).toBe(400);
  });
});
