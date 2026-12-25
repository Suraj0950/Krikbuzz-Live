import { createMatchState } from '@krikbuzz/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { useMatchStore } from '@/store/matchStore';
import { ball } from './fixtures';

const store = () => useMatchStore.getState();

beforeEach(() => {
  useMatchStore.setState({ feed: [], earlyLines: [], liveBall: null });
  store().loadSnapshot({ id: 'demo', name: 'Demo', status: 'live', state: createMatchState('demo'), updatedAt: '' }, null);
});

describe('matchStore', () => {
  it('scores balls locally and lists them newest first', () => {
    store().applyDeliveries([ball(1, { runs: 4, batRuns: 4 }), ball(2)], false);
    expect(store().state!.innings[0]).toMatchObject({ runs: 4, legalBalls: 2 });
    expect(store().feed.map((item) => item.ball.seq)).toEqual([2, 1]);
    expect(store().liveBall!.seq).toBe(2);
  });

  it('does not celebrate replayed balls', () => {
    store().applyDeliveries([ball(1)], true);
    expect(store().liveBall).toBeNull();
  });

  it('attaches commentary whether it arrives after or before its ball', () => {
    const line = (seq: number) => ({ seq, text: `line ${seq}`, source: 'template' as const });
    store().applyDeliveries([ball(1)], false);
    store().addCommentary(line(1));
    store().addCommentary(line(2));
    store().applyDeliveries([ball(2)], false);
    expect(store().feed.map((item) => item.commentary?.text)).toEqual(['line 2', 'line 1']);
  });

  it('merges older pages without duplicating or losing commentary', () => {
    store().applyDeliveries([ball(1), ball(2)], false);
    store().mergeFeed([{ ball: ball(2), commentary: null }, { ball: ball(1), commentary: { seq: 1, text: 'one', source: 'ai' } }], null);
    expect(store().feed).toHaveLength(2);
    expect(store().feed[1]!.commentary!.text).toBe('one');
  });
});
