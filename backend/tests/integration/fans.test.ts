import {
  bucketForRuns, nextOpenOver, scorePrediction,
  type ChatMessage, type LeaderboardEntry, type MatchState, type OverRef, type Prediction, type PredictionBucket,
} from '@krikbuzz/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Application } from '../../src/application';
import { ChatMessageModel } from '../../src/models/chatMessage.model';
import { PredictionModel } from '../../src/models/prediction.model';
import { ballRepository } from '../../src/repositories/ball.repository';
import { matchRepository } from '../../src/repositories/match.repository';
import { api, bowlMany, signUp, useTestEnvironment } from '../helpers/testApp';
import { TestFan, until } from '../helpers/wsClient';

const environment = useTestEnvironment();
let app: Application;
beforeAll(async () => {
  app = await environment.start();
  await bowlMany(app, 3);
});

type Fan = Awaited<ReturnType<typeof signUp>>;
const state = async (): Promise<MatchState> => (await matchRepository.loadState('demo'))!;
const predict = (fan: Fan, over: OverRef, bucket = '6-10') =>
  api(app).post('/api/matches/demo/predictions').set(fan.auth).send({ ...over, bucket });
const errorCode = (response: { body: unknown }) => (response.body as { error: { code: string } }).error.code;
const mine = async (fan: Fan) =>
  (await api(app).get('/api/matches/demo/predictions/me').set(fan.auth)).body as { predictions: Prediction[]; stats: { points: number; correct: number } };

async function playUntilOverIsDone({ innings, over }: OverRef): Promise<void> {
  for (;;) {
    const open = nextOpenOver(await state());
    if (open.innings > innings || (open.innings === innings && open.over > over + 1)) return;
    await bowlMany(app, 1);
  }
}

describe('predictions', () => {
  it('accepts the next over once per user', async () => {
    const fan = await signUp(app);
    const over = nextOpenOver(await state());
    const response = await predict(fan, over);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ prediction: { ...over, bucket: '6-10', status: 'open', points: 0 } });
    const again = await predict(fan, over, '11+');
    expect([again.status, errorCode(again)]).toEqual([409, 'ALREADY_PREDICTED']);
  });

  it('accepts only one of several simultaneous submissions', async () => {
    const fan = await signUp(app);
    const over = nextOpenOver(await state());
    const responses = await Promise.all((['0-5', '6-10', '11+', '0-5'] as const).map((bucket) => predict(fan, over, bucket)));
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409, 409, 409]);
  });

  it('rejects an over that has started, and invalid input', async () => {
    const fan = await signUp(app);
    const open = nextOpenOver(await state());
    const started = await predict(fan, { ...open, over: open.over - 1 });
    expect([started.status, errorCode(started)]).toEqual([409, 'PREDICTION_LOCKED']);
    expect((await predict(fan, { innings: open.innings + 5, over: 0 })).status).toBe(400);
    expect((await predict(fan, { ...open, over: 20 })).status).toBe(400);
    expect((await predict(fan, open, '7-9')).status).toBe(400);
  });

  it('never keeps a prediction that raced with the first ball of its over', async () => {
    for (let round = 0; round < 4; round += 1) {
      while ((await state()).innings.at(-1)!.legalBalls % 6 !== 0) await bowlMany(app, 1);
      const over = nextOpenOver(await state());
      const fans = await Promise.all(Array.from({ length: 6 }, () => signUp(app)));
      const [responses] = await Promise.all([Promise.all(fans.map((fan) => predict(fan, over))), bowlMany(app, 1)]);
      const accepted = responses.filter((response) => response.status === 201).length;
      responses.filter((response) => response.status !== 201).forEach((response) => expect(errorCode(response)).toBe('PREDICTION_LOCKED'));
      expect(await PredictionModel.countDocuments({ ...over, userId: { $in: fans.map((fan) => fan.user.id) } })).toBe(accepted);
    }
  });

  it('scores exact, adjacent and wrong buckets once, and ranks the leaderboard', async () => {
    const fans = { '0-5': await signUp(app, 'Low'), '6-10': await signUp(app, 'Mid'), '11+': await signUp(app, 'High') };
    const target = nextOpenOver(await state());
    for (const [bucket, fan] of Object.entries(fans)) expect((await predict(fan, target, bucket)).status).toBe(201);
    await playUntilOverIsDone(target);

    const runs = await ballRepository.overRuns('demo', target);
    if (runs === null) return; // The innings ended first; covered by the void test below.
    const actual = bucketForRuns(runs);
    const settled = async () => Promise.all(Object.values(fans).map(async (fan) => (await mine(fan)).predictions[0]!));
    await expect.poll(async () => (await settled()).every((prediction) => prediction.status === 'scored')).toBe(true);

    for (const [bucket, fan] of Object.entries(fans) as [PredictionBucket, Fan][]) {
      expect((await mine(fan)).predictions[0]).toMatchObject({ overRuns: runs, points: scorePrediction(bucket, actual) });
    }
    // Settling again, even concurrently, changes nothing.
    await Promise.all([1, 2, 3].map(() => app.predictions.settleOver('demo', target)));
    await app.predictions.settleDue('demo', await state());
    expect((await mine(fans[actual])).stats).toMatchObject({ points: 10, correct: 1 });

    const response = await api(app).get('/api/matches/demo/leaderboard').set(fans[actual].auth);
    const { leaderboard, me } = response.body as { leaderboard: LeaderboardEntry[]; me: LeaderboardEntry };
    expect(leaderboard[0]).toMatchObject({ rank: 1, totalPoints: 10, correctPredictions: 1 });
    expect(leaderboard.map((entry) => entry.totalPoints)).toEqual(leaderboard.map((entry) => entry.totalPoints).sort((a, b) => b - a));
    expect(me).toMatchObject({ userId: fans[actual].user.id, rank: 1, totalPoints: 10, totalPredictions: 1 });
  });

  it('voids a prediction for an over that is never bowled', async () => {
    const fan = await signUp(app);
    const { innings } = nextOpenOver(await state());
    // Settling an over that has no deliveries is what happens when an innings ends early.
    await PredictionModel.create({ matchId: 'demo', userId: fan.user.id, innings, over: 19, bucket: '0-5' });
    await app.predictions.settleOver('demo', { innings, over: 19 });
    expect((await mine(fan)).predictions[0]).toMatchObject({ status: 'void', points: 0 });
  });
});

describe('chat', () => {
  const say = (fan: Fan, text: unknown) => api(app).post('/api/matches/demo/chat').set(fan.auth).send({ text });

  it('stores a message and broadcasts it live', async () => {
    const [fan, watcher] = [await signUp(app, 'Chatty'), await new TestFan(app, 'matchId=demo').synced()];
    const response = await say(fan, 'What a fantastic six! <script>alert(1)</script>');
    expect(response.status).toBe(201);
    const { message } = response.body as { message: ChatMessage };
    expect(message).toMatchObject({ username: 'Chatty', role: 'fan', text: 'What a fantastic six! alert(1)' });
    await until(() => watcher.has('chat'));
    expect(watcher.frames.find((frame) => frame.type === 'chat')!.data).toEqual(message);
    const history = await api(app).get('/api/matches/demo/chat');
    expect((history.body as { messages: ChatMessage[] }).messages.at(-1)).toEqual(message);
    watcher.drop();
  });

  it('blocks abuse with 422 and neither stores nor broadcasts it', async () => {
    const [fan, watcher] = [await signUp(app), await new TestFan(app, 'matchId=demo').synced()];
    const before = await ChatMessageModel.countDocuments();
    const response = await say(fan, 'I will kill you');
    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ error: { code: 'MESSAGE_BLOCKED', details: { category: 'threat' } } });
    await say(fan, 'Sorry, great match');
    await until(() => watcher.has('chat'));
    expect(watcher.frames.filter((frame) => frame.type === 'chat')).toHaveLength(1);
    expect(await ChatMessageModel.countDocuments()).toBe(before + 1);
    watcher.drop();
  });

  it('allows five messages per ten seconds, across instances', async () => {
    const [fan, other] = [await signUp(app), await environment.start()];
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const target = i % 2 ? other : app;
      const response = await api(target).post('/api/matches/demo/chat').set(fan.auth).send({ text: `Message ${i}` });
      statuses.push(response.status);
      if (response.status === 429) expect(Number(response.headers['retry-after'])).toBeLessThanOrEqual(10);
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    expect((await say(await signUp(app), 'Hello')).status).toBe(201);
    await environment.stop(other);
  });

  it('validates length and emptiness', async () => {
    const fan = await signUp(app);
    for (const text of ['', '   ', 'x'.repeat(281), undefined]) expect((await say(fan, text)).status).toBe(400);
  });
});
