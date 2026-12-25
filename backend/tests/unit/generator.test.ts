import { MAX_OVERS_PER_BOWLER, applyBall, createMatchState, rebuildFixture, type Ball } from '@krikbuzz/shared';
import { describe, expect, it } from 'vitest';
import { generateBall } from '../../src/simulator/generator';

/** Small deterministic PRNG (mulberry32), so a failure is reproducible. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('generateBall', () => {
  // 20,000 deliveries in four parts, so that no part nears the timeout on a slow machine.
  it.each([7, 8, 9, 10])('plays 5,000 deliveries without ever breaking the laws or the totals (seed %i)', (seed) => {
    const rng = seeded(seed);
    let state = createMatchState('demo');
    let fixtureBalls: Ball[] = [];
    const seen = new Set<string>();

    for (let i = 1; i <= 5_000; i += 1) {
      const wasFreeHit = state.innings.at(-1)?.isFreeHit && !state.innings.at(-1)!.isComplete;
      const ball = generateBall(state, rng);
      expect(ball.seq).toBe(i);
      expect(ball.runs).toBe(ball.batRuns + ball.extras);
      if (wasFreeHit && ball.isWicket) expect(ball.dismissalType).toBe('run out');
      if (!ball.isLegal) expect(ball.isWicket).toBe(false);
      seen.add(ball.isWicket ? ball.dismissalType! : (ball.extraType ?? String(ball.batRuns)));

      state = applyBall(state, ball);
      if (fixtureBalls[0]?.fixture !== ball.fixture) fixtureBalls = [];
      fixtureBalls.push(ball);

      const innings = state.innings.at(-1)!;
      if (!innings.isComplete) continue;
      const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
      expect(sum(innings.batting.map((line) => line.runs)) + innings.extras.total).toBe(innings.runs);
      expect(sum(innings.bowling.map((line) => line.runs)) + innings.extras.byes + innings.extras.legByes).toBe(innings.runs);
      expect(sum(innings.bowling.map((line) => line.legalBalls))).toBe(innings.legalBalls);
      expect(sum(innings.overs.map((over) => over.runs))).toBe(innings.runs);
      expect(innings.batting.filter((line) => line.isOut)).toHaveLength(innings.wickets);
      expect(Math.max(...innings.bowling.map((line) => line.legalBalls))).toBeLessThanOrEqual(MAX_OVERS_PER_BOWLER * 6);
      innings.overs.slice(1).forEach((over, index) => expect(over.bowler).not.toBe(innings.overs[index]!.bowler));
      // The incremental state must equal a from-scratch rebuild of the stored deliveries.
      const rebuilt = rebuildFixture('demo', fixtureBalls);
      expect(rebuilt.innings).toEqual(state.innings);
      expect(rebuilt.result).toEqual(state.result);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['0', '1', '2', '3', '4', '6', 'wide', 'noball', 'bye', 'legbye', 'bowled', 'caught', 'lbw', 'stumped', 'run out']));
  });

  it('honours forced outcomes', () => {
    const state = createMatchState('demo');
    expect(generateBall(state, Math.random, 'six')).toMatchObject({ batRuns: 6, runs: 6, isLegal: true });
    expect(generateBall(state, Math.random, 'wicket')).toMatchObject({ isWicket: true });
    expect(generateBall(state, Math.random, 'wide')).toMatchObject({ extraType: 'wide', isLegal: false });
  });
});
