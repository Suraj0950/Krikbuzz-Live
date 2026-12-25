import { DEMO_MATCH_ID } from '@krikbuzz/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Application } from '../../src/application';
import { ballRepository } from '../../src/repositories/ball.repository';
import { bowlMany, useTestEnvironment } from '../helpers/testApp';
import { TestFan, range, until } from '../helpers/wsClient';

const environment = useTestEnvironment();
let first: Application;
let second: Application;
beforeAll(async () => {
  [first, second] = await Promise.all([environment.start(), environment.start()]);
  await bowlMany(first, 120);
});

const lastSeq = () => ballRepository.lastSeq(DEMO_MATCH_ID);

describe('live delivery', () => {
  it('sends the contract frame to every client on every instance within a second', async () => {
    const fans = await Promise.all(range(1, 20).map((i) => new TestFan(i % 2 ? first : second, 'matchId=demo').synced()));
    const start = await lastSeq();
    const ball = await first.deliveries.bowl(DEMO_MATCH_ID);
    const sentAt = Date.now();
    await until(() => fans.every((fan) => fan.seqs.length === 1), 1000);
    expect(Date.now() - sentAt).toBeLessThan(1000);
    for (const fan of fans) {
      expect(fan.frames.find((frame) => frame.type === 'ball')).toEqual({ type: 'ball', seq: start + 1, matchId: 'demo', data: ball });
      fan.drop();
    }
  });
});

describe('replay', () => {
  it('sends everything after `since`, in order, before going live', async () => {
    const latest = await lastSeq();
    const fan = await new TestFan(first, 'matchId=demo&since=100').synced();
    expect(fan.seqs).toEqual(range(101, latest));
    await bowlMany(second, 3);
    await until(() => fan.seqs.length === latest - 100 + 3);
    expect(fan.seqs).toEqual(range(101, latest + 3));
    fan.drop();
  });

  it('delivers balls missed while disconnected, on a different instance', async () => {
    const fan = await new TestFan(first, 'matchId=demo').synced();
    const start = await lastSeq();
    await bowlMany(first, 3);
    await until(() => fan.seqs.length === 3);
    fan.drop();
    await bowlMany(first, 8);
    const returned = await new TestFan(second, `matchId=demo&since=${fan.seqs.at(-1)}`).synced();
    expect([...fan.seqs, ...returned.seqs]).toEqual(range(start + 1, start + 11));
    returned.drop();
  });

  it('has no gap, duplicate or reordering when clients join while balls are bowled flat out', async () => {
    let bowling = true;
    const producer = (async () => {
      while (bowling) await bowlMany(first, 1);
    })();
    const fans: { fan: TestFan; since: number }[] = [];
    for (let i = 0; i < 40; i += 1) {
      const since = Math.max(0, (await lastSeq()) - (i % 7) * 20);
      fans.push({ since, fan: new TestFan(i % 2 ? first : second, `matchId=demo&since=${since}`) });
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 15));
    }
    await Promise.all(fans.map(({ fan }) => fan.synced()));
    bowling = false;
    await producer;
    const end = await lastSeq();
    await until(() => fans.every(({ fan }) => fan.seqs.at(-1) === end));
    for (const { fan, since } of fans) {
      expect(fan.seqs).toEqual(range(since + 1, end));
      fan.drop();
    }
  });
});

describe('resilience', () => {
  it('repairs a ball whose broadcast was lost, even with no later ball to reveal the gap', async () => {
    const fan = await new TestFan(first, 'matchId=demo').synced();
    const start = await lastSeq();
    const silent = await environment.start({ REDIS_PREFIX: 'krik-test-isolated' });
    await bowlMany(silent, 1);
    await until(() => fan.seqs.length === 1, 4000);
    expect(fan.seqs).toEqual([start + 1]);
    fan.drop();
    await environment.stop(silent);
  });

  it('keeps delivering through the database when Redis is unreachable', async () => {
    const offline = await environment.start({ REDIS_URL: 'redis://127.0.0.1:1' });
    const fan = await new TestFan(offline, 'matchId=demo').synced();
    const start = await lastSeq();
    await bowlMany(offline, 4);
    await until(() => fan.seqs.length === 4, 6000);
    expect(fan.seqs).toEqual(range(start + 1, start + 4));
    fan.drop();
  }, 25_000);
});

describe('handshake', () => {
  it('rejects bad parameters with a specific close code', async () => {
    const cases = [['matchId=demo&since=abc', 4400], ['since=1', 4400], ['matchId=unknown', 4404]] as const;
    for (const [query, code] of cases) {
      const fan = new TestFan(first, query);
      await until(() => fan.closeCode !== null);
      expect(fan.closeCode, query).toBe(code);
    }
  });

  it('resets a client whose position is ahead of the log', async () => {
    const fan = await new TestFan(first, 'matchId=demo&since=99999').synced();
    const latest = await lastSeq();
    expect(fan.frames[0]).toMatchObject({ type: 'welcome', data: { reset: true, lastSeq: latest } });
    await bowlMany(first, 1);
    await until(() => fan.seqs.length === 1);
    expect(fan.seqs).toEqual([latest + 1]);
    fan.drop();
  });
});
