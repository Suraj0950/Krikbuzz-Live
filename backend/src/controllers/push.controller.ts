import type { RequestHandler } from 'express';
import { currentUser } from '../middlewares/auth.middleware';
import type { PushService } from '../services/push.service';
import { pushSubscriptionSchema, pushUnsubscribeSchema } from '../validators/body.validators';
import { parse } from '../validators/parse';

export function createPushController(push: PushService) {
  const key: RequestHandler = (_request, response) => {
    response.json({ publicKey: push.publicKey });
  };

  const subscribe: RequestHandler = async (request, response) => {
    await push.subscribe(currentUser(request).id, parse(pushSubscriptionSchema, request.body));
    response.status(204).end();
  };

  const unsubscribe: RequestHandler = async (request, response) => {
    await push.unsubscribe(currentUser(request).id, parse(pushUnsubscribeSchema, request.body).endpoint);
    response.status(204).end();
  };

  return { key, subscribe, unsubscribe };
}
