import type { Ball } from '@krikbuzz/shared';
import { describe, expect, it } from 'vitest';
import { FanConnection, ballFrame, type BallSource, type FrameSink } from '../../src/sockets/fanConnection';

const ball = (seq: number) => ({ matchId: 'demo', seq }) as Ball;

class FakeSink implements FrameSink {
  bufferedAmount = 0;
  isOpen = true;
  closedWith: number | null = null;
  readonly seqs: number[] = [];
  send(raw: string) {
    this.seqs.push((JSON.parse(raw) as Ball).seq);
  }
  close(code: number) {
    this.isOpen = false;
    this.closedWith = code;
  }
}

/** A ball log whose reads can be paused, to place live events at exact points of the handoff. */
class FakeLog implements BallSource {
  readonly stored: Ball[] = [];
  reads = 0;
  beforeRead: () => void | Promise<void> = () => undefined;
  append(...seqs: number[]) {
    this.stored.push(...seqs.map(ball));
  }
  async findRange(_matchId: string, after: number, upTo: number, limit: number) {
    this.reads += 1;
    const page = this.stored.filter(({ seq }) => seq > after && seq <= upTo).slice(0, limit);
    await this.beforeRead();
    return page;
  }
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const setup = (since: number) => {
  const sink = new FakeSink();
  const log = new FakeLog();
  const connection = new FanConnection('demo', sink, log, since);
  const live = (seq: number) => connection.onLiveBall(seq, ballFrame(ball(seq)));
  return { sink, log, connection, live };
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('FanConnection', () => {
  it('replays history in order across pages, then forwards live balls', async () => {
    const { sink, log, connection, live } = setup(100);
    log.append(...range(1, 1300));
    await connection.syncTo(1300);
    live(1301);
    expect(sink.seqs).toEqual(range(101, 1301));
    expect(log.reads).toBe(3);
  });

  it('holds balls that arrive during replay until history has been sent', async () => {
    const { sink, log, connection, live } = setup(100);
    log.append(...range(101, 105));
    log.beforeRead = () => {
      live(106);
      live(107);
      expect(sink.seqs).toEqual([]);
    };
    await connection.syncTo(105);
    expect(sink.seqs).toEqual(range(101, 107));
  });

  it('drops balls present in both the replay and the live buffer', async () => {
    const { sink, log, connection, live } = setup(0);
    log.append(1, 2, 3);
    log.beforeRead = () => [2, 3, 4, 3].forEach(live);
    await connection.syncTo(3);
    live(4);
    live(2);
    expect(sink.seqs).toEqual([1, 2, 3, 4]);
  });

  it('recovers a live gap from storage before sending anything newer', async () => {
    const { sink, log, connection, live } = setup(0);
    await connection.syncTo(0);
    live(1);
    log.append(1, 2, 3, 4);
    live(4);
    live(5);
    await settle();
    expect(sink.seqs).toEqual([1, 2, 3, 4, 5]);
    expect(connection.isLive).toBe(true);
  });

  it('recovers a gap inside the buffer', async () => {
    const { sink, log, connection, live } = setup(0);
    log.append(1, 2, 3, 4, 5);
    let first = true;
    log.beforeRead = () => {
      if (first) live(5);
      first = false;
    };
    await connection.syncTo(1);
    expect(sink.seqs).toEqual([1, 2, 3, 4, 5]);
  });

  it('reorders balls published out of order', async () => {
    const { sink, log, connection, live } = setup(0);
    await connection.syncTo(0);
    log.append(1, 2);
    live(2);
    live(1);
    await settle();
    expect(sink.seqs).toEqual([1, 2]);
  });

  it('catches up when the newest ball itself was lost', async () => {
    const { sink, log, connection } = setup(0);
    await connection.syncTo(0);
    log.append(1);
    connection.catchUp(1);
    await settle();
    expect(sink.seqs).toEqual([1]);
  });

  it('closes rather than skipping a ball it cannot find', async () => {
    const { sink, log, connection, live } = setup(0);
    await connection.syncTo(0);
    log.append(1);
    live(3);
    await settle();
    expect(sink.seqs).toEqual([1]);
    expect(sink.closedWith).toBe(1011);
  });

  it('disconnects a client that stops reading', () => {
    const { sink, connection } = setup(0);
    sink.bufferedAmount = 10 * 1024 * 1024;
    connection.sendRaw('{}');
    expect(sink.closedWith).toBe(4408);
  });

  it('survives randomised interleavings of publishing, loss, duplication and storage delay', async () => {
    for (let round = 0; round < 60; round += 1) {
      const start = Math.floor(Math.random() * 20);
      const { sink, log, connection, live } = setup(start);
      log.append(...range(1, 40));
      log.beforeRead = () => new Promise((resolve) => setTimeout(resolve, Math.random() * 2));
      const joined = connection.syncTo(40);
      for (const seq of range(41, 80)) {
        log.append(seq);
        const roll = Math.random();
        if (roll > 0.15) live(seq);
        if (roll > 0.85) live(seq - 1);
        if (roll > 0.5) await new Promise((resolve) => setImmediate(resolve));
      }
      await joined;
      await settle();
      connection.catchUp(80);
      while (!connection.isLive) await settle();
      connection.catchUp(80);
      while (!connection.isLive) await settle();
      expect(sink.seqs).toEqual(range(start + 1, 80));
    }
  });
});
