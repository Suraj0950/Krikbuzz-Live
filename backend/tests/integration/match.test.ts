import { UNKNOWN_ANSWER, applyBalls, createMatchState, type AskEvent, type Ball, type MatchSummary } from '@krikbuzz/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { LlmConversation } from '../../src/ai/provider';
import type { Application } from '../../src/application';
import { BallModel } from '../../src/models/ball.model';
import { CommentaryModel } from '../../src/models/commentary.model';
import { MatchModel } from '../../src/models/match.model';
import { matchRepository } from '../../src/repositories/match.repository';
import { api, bowlMany, signUp, useTestEnvironment } from '../helpers/testApp';
import { range, until } from '../helpers/wsClient';

const environment = useTestEnvironment();
let app: Application;
beforeAll(async () => {
  app = await environment.start();
  await bowlMany(app, 330);
});

const getBalls = async (since?: number) =>
  ((await api(app).get('/api/matches/demo/balls').query(since === undefined ? {} : { since })).body as { balls: Ball[] }).balls;
const getMatch = async () => ((await api(app).get('/api/matches/demo')).body as { match: MatchSummary }).match;

describe('ball log', () => {
  it('stores gap-free increasing sequence numbers', async () => {
    expect((await getBalls()).map((ball) => ball.seq)).toEqual(range(1, 330));
  });

  it('returns exactly the balls after `since`', async () => {
    expect((await getBalls(325)).map((ball) => ball.seq)).toEqual([326, 327, 328, 329, 330]);
    expect(await getBalls(330)).toEqual([]);
    expect((await api(app).get('/api/matches/demo/balls?since=-1')).status).toBe(400);
    expect((await api(app).get('/api/matches/demo/balls?since=abc')).status).toBe(400);
  });

  it('serves a scoreboard equal to folding the raw balls', async () => {
    const match = await getMatch();
    expect(match.state).toEqual(applyBalls(createMatchState('demo'), await getBalls()));
    const list = await api(app).get('/api/matches');
    expect(list.body).toMatchObject({ matches: [{ id: 'demo', status: 'live' }] });
  });

  it('rejects a duplicate sequence number at the database', async () => {
    const [ball] = await getBalls(329);
    await expect(BallModel.create(ball!)).rejects.toMatchObject({ code: 11000 });
  });
});

describe('competing writers', () => {
  it('never duplicates or skips a ball', async () => {
    const other = await environment.start();
    await Promise.all([bowlMany(app, 25), bowlMany(other, 25), bowlMany(app, 10), bowlMany(other, 15), bowlMany(app, 15)]);
    expect((await getBalls(330)).map((ball) => ball.seq)).toEqual(range(331, 420));
    expect((await getMatch()).state).toEqual(applyBalls(createMatchState('demo'), await getBalls()));
    await environment.stop(other);
  });

  it('elects a single simulator and fails over when it stops', async () => {
    const simulators = await Promise.all([1, 2].map(() => environment.start({ SERVICES: 'simulator', BALL_INTERVAL_MS: '60' })));
    const before = (await getMatch()).state.lastSeq;
    const startedAt = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const bowled = (await getMatch()).state.lastSeq - before;
    // One simulator bowls at most once per interval; two would bowl about twice that.
    const oneSimulator = (Date.now() - startedAt) / 60;
    expect(bowled).toBeGreaterThan(3);
    expect(bowled).toBeLessThan(oneSimulator * 1.3 + 2);

    await environment.stop(simulators[0]!);
    const handover = (await getMatch()).state.lastSeq;
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect((await getMatch()).state.lastSeq).toBeGreaterThan(handover);
    await environment.stop(simulators[1]!);
    const all = await getBalls();
    expect(all.map((ball) => ball.seq)).toEqual(range(1, all.length));
  });
});

describe('restart recovery', () => {
  it('rebuilds a stale snapshot from the ball log and carries on', async () => {
    const { state } = await getMatch();
    await MatchModel.updateOne({ _id: 'demo' }, { $set: { state: createMatchState('demo'), lastSeq: 0 } });
    expect(await matchRepository.loadState('demo')).toEqual(state);
    const restarted = await environment.start();
    await bowlMany(restarted, 1);
    expect((await getMatch()).state.lastSeq).toBe(state.lastSeq + 1);
    await environment.stop(restarted);
  });
});

describe('history and commentary', () => {
  it('archives finished innings with a summary', async () => {
    const response = await api(app).get('/api/matches/demo/history');
    const { fixtures } = response.body as { fixtures: { fixture: number; result: { summary: string }; innings: unknown[] }[] };
    expect(fixtures[0]!.result.summary).toBeTruthy();
    expect(fixtures[0]!.innings).toHaveLength(2);
    const detail = await api(app).get(`/api/matches/demo/fixtures/${fixtures[0]!.fixture}`);
    expect(detail.body).toMatchObject({ innings: [{ summary: { highlights: { length: 3 } } }, { result: { summary: fixtures[0]!.result.summary } }] });
  });

  it('writes one commentary line per ball in the background, including lost jobs', async () => {
    const { lastSeq } = (await getMatch()).state;
    const worker = await environment.start({ SERVICES: 'worker' });
    let count = 0;
    await until(() => {
      void CommentaryModel.countDocuments().then((value) => (count = value));
      return count >= lastSeq;
    });
    await CommentaryModel.deleteOne({ matchId: 'demo', seq: lastSeq });
    await BallModel.updateOne({ matchId: 'demo', seq: lastSeq }, { timestamp: new Date(Date.now() - 60_000) });
    expect(await worker.commentary.sweep('demo')).toBe(1);
    expect(await CommentaryModel.countDocuments()).toBe(lastSeq);

    const page = await api(app).get('/api/matches/demo/commentary?limit=5');
    expect(page.body).toMatchObject({ items: { length: 5 }, nextBefore: lastSeq - 4 });
    expect((page.body as { items: { ball: Ball; commentary: { seq: number } }[] }).items.every((item) => item.ball.seq === item.commentary.seq)).toBe(true);
  });
});

describe('Ask the Match', () => {
  let auth: { Authorization: string };
  beforeAll(async () => {
    ({ auth } = await signUp(app));
  });
  const ask = async (question: unknown) => api(app).post('/api/matches/demo/ask').set(auth).send({ question });

  it('answers visitors, but holds conversations only with logged-in fans', async () => {
    const asVisitor = (path: string) => api(app).post(`/api/matches/demo/${path}`).send({ question: 'What is the score?' });
    expect((await asVisitor('ask')).body).toMatchObject({ grounded: true });
    expect((await asVisitor('ask/stream')).status).toBe(401);
  });

  it('answers from the stored deliveries', async () => {
    const { state } = await getMatch();
    const batters = state.innings.flatMap((innings) => innings.batting);
    const best = Math.max(...batters.map((line) => line.runs));
    const { answer } = (await ask('Who is the top scorer?')).body as { answer: string };
    if (best > 0) {
      expect(answer).toContain(batters.find((line) => line.runs === best)!.name);
      expect(answer).toContain(`${best} run`);
    }
    const innings = state.innings.at(-1)!;
    expect((await ask('What is the score?')).body).toMatchObject({ answer: expect.stringContaining(`${innings.runs}/${innings.wickets}`) as string, grounded: true });
  });

  it('refuses what it cannot verify', async () => {
    expect((await ask('What is the weather like?')).body).toMatchObject({ answer: UNKNOWN_ANSWER, grounded: false });
  });

  it('validates the question', async () => {
    for (const question of ['', undefined, 'x'.repeat(301), 5]) expect((await ask(question)).status).toBe(400);
  });

  describe('as a conversation', () => {
    const converse = async (target: typeof app, body: object) => {
      const response = await api(target).post('/api/matches/demo/ask/stream').set(auth).send(body);
      const events = response.text.split('\n\n').filter(Boolean).map((line) => JSON.parse(line.slice('data: '.length)) as AskEvent);
      return { response, events };
    };

    it('computes the answer when there is no AI', async () => {
      const { response, events } = await converse(app, { question: 'What is the score?' });
      expect(response.headers['content-type']).toContain('text/event-stream');
      expect(events.map((event) => event.type)).toEqual(['thinking', 'text', 'done']);
      expect(events.at(-1)).toEqual({ type: 'done', source: 'template', grounded: true, isAiDown: false });
    });

    it('shows the AI reply only when its figures are on the scorecard', async () => {
      const seen: LlmConversation[] = [];
      let reply = 'Mumbai look good.';
      const aiProvider = {
        name: 'fake', model: 'fake', complete: () => Promise.resolve(''),
        converse: (conversation: LlmConversation) => {
          seen.push(conversation);
          return Promise.resolve(reply);
        },
      };
      const withAi = await environment.start({}, { aiProvider });
      const { state } = await getMatch();
      reply = `${state.innings[0]!.batting[0]!.name} has looked good.`;
      const { events } = await converse(withAi, { question: 'Why?', history: [{ question: 'Who will win?', answer: 'Hard to say.' }] });
      expect(events.slice(1)).toEqual([{ type: 'text', text: reply }, { type: 'done', source: 'ai', grounded: true, isAiDown: false }]);
      expect(seen[0]!.messages.map(({ content }) => content)).toEqual(['Who will win?', 'Hard to say.', 'Why?']);
      expect(seen[0]!.system).toContain(state.innings[0]!.batting[0]!.name);

      reply = 'The top scorer has 9999 runs!';
      const computed = await converse(withAi, { question: 'Who is the top scorer?' });
      expect(computed.response.text).not.toContain('9999');
      expect(computed.events.at(-1)).toEqual({ type: 'done', source: 'template', grounded: true, isAiDown: false });
      expect((await converse(withAi, { question: 'Tell me a story' })).events[1]).toEqual({ type: 'text', text: UNKNOWN_ANSWER });

      const calls = seen.length;
      expect((await converse(withAi, { question: 'What is the weather like?' })).events[1]).toEqual({ type: 'text', text: UNKNOWN_ANSWER });
      expect(seen).toHaveLength(calls);
      await environment.stop(withAi);
    });

    it('says when the AI is down, and rejects an oversized history', async () => {
      const withAi = await environment.start({}, { aiProvider: { name: 'fake', model: 'fake', complete: () => Promise.reject(new Error('down')) } });
      expect((await converse(withAi, { question: 'What is the score?' })).events.at(-1)).toMatchObject({ source: 'template', isAiDown: true });
      await environment.stop(withAi);
      const history = Array(4).fill({ question: 'a', answer: 'b' }) as unknown[];
      expect((await api(app).post('/api/matches/demo/ask/stream').set(auth).send({ question: 'What is the score?', history })).status).toBe(400);
    });
  });

  it('discards an AI answer with invented numbers but keeps a faithful one', async () => {
    let reply = 'The top scorer has 9999 runs!';
    const aiProvider = { name: 'fake', model: 'fake', complete: () => Promise.resolve(reply) };
    const withAi = await environment.start({}, { aiProvider });
    const askAi = async () => (await api(withAi).post('/api/matches/demo/ask').set(auth).send({ question: 'What is the score?' })).body as { answer: string; source: string };
    const invented = await askAi();
    expect(invented.answer).not.toContain('9999');
    expect(invented.source).toBe('template');
    reply = `Here you go: ${invented.answer}`;
    expect(await askAi()).toMatchObject({ answer: reply, source: 'ai' });
    await environment.stop(withAi);
  });
});
