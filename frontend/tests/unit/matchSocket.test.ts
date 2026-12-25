import type { Ball, ServerFrame } from '@krikbuzz/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchSocket, reconnectDelay } from '@/services/matchSocket';
import { ball } from './fixtures';

class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  close = vi.fn();
  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }
  emit(...frames: ServerFrame[]) {
    frames.forEach((frame) => this.onmessage?.({ data: JSON.stringify(frame) }));
  }
}
const ballFrame = (seq: number): ServerFrame => ({ type: 'ball', matchId: 'demo', seq, data: ball(seq) });
const synced: ServerFrame = { type: 'synced', matchId: 'demo', data: { lastSeq: 0 } };
const latest = () => FakeWebSocket.instances.at(-1)!;

let socket: MatchSocket;
let received: { seqs: number[]; isReplay: boolean }[];
let log: string[];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeWebSocket);
  FakeWebSocket.instances = [];
  received = [];
  log = [];
  socket = new MatchSocket('demo', 10, {
    onBalls: (balls: Ball[], isReplay) => {
      received.push({ seqs: balls.map(({ seq }) => seq), isReplay });
      log.push('balls');
    },
    onFrame: (frame) => log.push(frame.type),
    onStatus: (status) => log.push(status),
  });
});
afterEach(() => {
  socket.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('MatchSocket', () => {
  it('asks for everything after the snapshot and batches the replay', () => {
    expect(latest().url).toContain('matchId=demo&since=10');
    latest().emit(ballFrame(11), ballFrame(12), synced, ballFrame(13));
    vi.advanceTimersByTime(50);
    expect(received).toEqual([{ seqs: [11, 12], isReplay: true }, { seqs: [13], isReplay: false }]);
  });

  it('applies pending balls before a frame that refers to them', () => {
    latest().emit(synced, ballFrame(11), { type: 'commentary', matchId: 'demo', data: { seq: 11, text: 'x', source: 'template' } });
    expect(log.slice(-2)).toEqual(['balls', 'commentary']);
  });

  it('resumes from the last ball after a drop and ignores duplicates', () => {
    latest().emit(synced, ballFrame(11));
    latest().onclose!();
    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(latest().url).toContain('since=11');
    latest().emit(ballFrame(11), ballFrame(12));
    vi.advanceTimersByTime(50);
    expect(received.flatMap(({ seqs }) => seqs)).toEqual([11, 12]);
  });

  it('reconnects instead of accepting a gap', () => {
    latest().emit(synced, ballFrame(11), ballFrame(13));
    vi.advanceTimersByTime(1000);
    expect(received.flatMap(({ seqs }) => seqs)).toEqual([11]);
    expect(latest().url).toContain('since=11');
  });

  it('treats prolonged silence as a dead connection', () => {
    latest().emit(synced);
    vi.advanceTimersByTime(21_000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('stays closed after stop', () => {
    socket.stop();
    vi.advanceTimersByTime(60_000);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('backs off exponentially up to a limit', () => {
    expect([0, 1, 2, 3].map((attempt) => reconnectDelay(attempt, () => 1))).toEqual([500, 1000, 2000, 4000]);
    expect(reconnectDelay(20, () => 1)).toBe(30_000);
    expect(reconnectDelay(20, () => 0)).toBe(15_000);
  });
});
