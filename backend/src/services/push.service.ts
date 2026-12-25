import { getTeam, type Ball, type MatchState } from '@krikbuzz/shared';
import { sendNotification } from 'web-push';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { PushSubscriptionModel, type PushSubscriptionRecord } from '../models/pushSubscription.model';
import type { PushSubscriptionInput } from '../validators/body.validators';

const SEND_CONCURRENCY = 20;
const GONE = new Set([404, 410]);

export type PushSender = (subscription: PushSubscriptionInput, payload: string) => Promise<unknown>;

/** Web Push for wickets. Disabled unless VAPID keys are configured. */
export class PushService {
  readonly publicKey: string | null = null;
  private readonly send: PushSender;

  constructor(env: Env, private readonly logger: Logger, sender?: PushSender) {
    const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env;
    if (publicKey && privateKey && subject) this.publicKey = publicKey;
    this.send =
      sender ??
      ((subscription, payload) =>
        sendNotification(subscription, payload, {
          TTL: 60,
          vapidDetails: { subject: subject!, publicKey: publicKey!, privateKey: privateKey! },
        }));
  }

  async subscribe(userId: string, { endpoint, keys }: PushSubscriptionInput): Promise<void> {
    await PushSubscriptionModel.updateOne({ endpoint }, { $set: { userId, keys } }, { upsert: true });
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await PushSubscriptionModel.deleteOne({ endpoint, userId });
  }

  async notifyWicket(ball: Ball, state: MatchState): Promise<void> {
    if (!this.publicKey) return;
    const innings = state.innings.at(-1)!;
    const payload = JSON.stringify({
      title: `Wicket! ${ball.dismissedPlayer} is out`,
      body: `${getTeam(ball.battingTeam).name} ${innings.runs}/${innings.wickets}. ${ball.dismissalType}, bowler ${ball.bowler}.`,
      tag: `wicket-${ball.matchId}`,
      url: `/match/${ball.matchId}`,
    });
    let batch: PushSubscriptionRecord[] = [];
    for await (const subscription of PushSubscriptionModel.find().lean<PushSubscriptionRecord[]>().cursor()) {
      batch.push(subscription);
      if (batch.length < SEND_CONCURRENCY) continue;
      await this.sendBatch(batch, payload);
      batch = [];
    }
    await this.sendBatch(batch, payload);
  }

  private async sendBatch(batch: PushSubscriptionRecord[], payload: string): Promise<void> {
    const results = await Promise.allSettled(batch.map(({ endpoint, keys }) => this.send({ endpoint, keys }, payload)));
    const expired: string[] = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') return;
      const { statusCode } = result.reason as { statusCode?: number };
      if (statusCode && GONE.has(statusCode)) expired.push(batch[index]!.endpoint);
      else this.logger.warn({ statusCode }, 'Push notification failed');
    });
    if (expired.length > 0) await PushSubscriptionModel.deleteMany({ endpoint: { $in: expired } });
  }
}
