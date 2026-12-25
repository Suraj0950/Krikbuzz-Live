import { describe, expect, it } from 'vitest';
import {
  SequenceGapError,
  applyBall,
  applyBalls,
  createMatchState,
  formatOvers,
  getChase,
  getFixture,
  runRate,
  type Ball,
  type MatchState,
} from '../index';

/** Bowls a delivery that is consistent with the current state, apart from the overrides. */
function bowl(state: MatchState, overrides: Partial<Ball> = {}): MatchState {
  const current = state.innings.at(-1);
  const fresh = !current || current.isComplete;
  const innings = fresh ? (current?.innings ?? 0) + 1 : current.innings;
  const fixtureNumber = Math.ceil(innings / 2);
  const fixture = getFixture(fixtureNumber);
  const [batting, bowling] = innings % 2 ? [fixture.first, fixture.second] : [fixture.second, fixture.first];
  const legalBalls = fresh ? 0 : current.legalBalls;
  const over = Math.floor(legalBalls / 6);
  const batRuns = overrides.batRuns ?? 0;
  const extras = overrides.extras ?? 0;
  const batsman = fresh ? batting.squad[0]!.name : current.striker!;
  return applyBall(state, {
    matchId: 'demo', seq: state.lastSeq + 1, innings, fixture: fixtureNumber, over, ball: (legalBalls % 6) + 1,
    runs: batRuns + extras, batRuns, extras, extraType: null, isLegal: true, isFreeHit: false, isWicket: false,
    dismissalType: null, dismissedPlayer: overrides.isWicket ? batsman : null, fielder: null, batsman,
    nonStriker: fresh ? batting.squad[1]!.name : current.nonStriker!,
    bowler: bowling.squad[10 - (over % 2)]!.name,
    battingTeam: batting.id, bowlingTeam: bowling.id, timestamp: new Date(0).toISOString(), ...overrides,
  });
}

const play = (...balls: Partial<Ball>[]): MatchState => balls.reduce<MatchState>((state, ball) => bowl(state, ball), createMatchState('demo'));
const live = (state: MatchState) => state.innings.at(-1)!;
const times = (count: number, ball: Partial<Ball> = {}): Partial<Ball>[] => Array.from({ length: count }, () => ball);

const wide = { extraType: 'wide', extras: 1, isLegal: false } as const;
const noBall = { extraType: 'noball', extras: 1, isLegal: false } as const;
const bowled = { isWicket: true, dismissalType: 'bowled' } as const;

describe('overs', () => {
  it('formats legal balls without decimal arithmetic', () => {
    expect([0, 5, 6, 7, 119, 120].map(formatOvers)).toEqual(['0.0', '0.5', '1.0', '1.1', '19.5', '20.0']);
  });

  it('counts legal deliveries only', () => {
    const state = play(...times(5), wide, noBall, wide);
    expect(formatOvers(live(state).legalBalls)).toBe('0.5');
    expect(live(state).currentOver.deliveries).toBe(8);
    expect(formatOvers(live(bowl(state)).legalBalls)).toBe('1.0');
  });

  it('derives the run rate from balls, not from the "0.5" notation', () => {
    expect(runRate(10, 5)).toBe(12);
    expect(runRate(0, 0)).toBe(0);
    expect(runRate(100, 75)).toBe(8);
  });
});

describe('extras', () => {
  it('charges wides to the bowler and not as a ball faced', () => {
    const innings = live(play({ ...wide, extras: 5 }));
    expect(innings).toMatchObject({ runs: 5, legalBalls: 0, extras: { wides: 5, total: 5 } });
    expect(innings.bowling[0]).toMatchObject({ runs: 5, wides: 1, legalBalls: 0 });
    expect(innings.batting[0]).toMatchObject({ runs: 0, balls: 0 });
  });

  it('splits a no-ball between extras and the batter, and awards a free hit', () => {
    const innings = live(play({ ...noBall, batRuns: 4 }));
    expect(innings).toMatchObject({ runs: 5, legalBalls: 0, isFreeHit: true, extras: { noBalls: 1, total: 1 } });
    expect(innings.batting[0]).toMatchObject({ runs: 4, balls: 1, fours: 1 });
    expect(innings.bowling[0]).toMatchObject({ runs: 5, noBalls: 1 });
  });

  it('keeps the free hit through a wide until a legal ball', () => {
    expect(live(play(noBall, wide)).isFreeHit).toBe(true);
    expect(live(play(noBall, wide, {})).isFreeHit).toBe(false);
  });

  it('does not charge byes and leg-byes to the bowler', () => {
    const innings = live(play({ extraType: 'bye', extras: 4 }, { extraType: 'legbye', extras: 1 }));
    expect(innings).toMatchObject({ runs: 5, legalBalls: 2, extras: { byes: 4, legByes: 1, total: 5 } });
    expect(innings.bowling[0]).toMatchObject({ runs: 0, legalBalls: 2 });
  });
});

describe('strike rotation', () => {
  const [opener, partner] = getFixture(1).first.squad.map((player) => player.name);

  it.each([
    ['a single', [{ batRuns: 1 }], partner],
    ['two runs', [{ batRuns: 2 }], opener],
    ['one leg-bye', [{ extraType: 'legbye', extras: 1 }], partner],
    ['a plain wide', [wide], opener],
    ['a wide plus one run', [{ ...wide, extras: 2 }], partner],
    ['the end of an over', times(6), partner],
    ['a single off the last ball', [...times(5), { batRuns: 1 }], opener],
  ] as [string, Partial<Ball>[], string][])('after %s', (_name, balls, expected) => {
    expect(live(play(...balls)).striker).toBe(expected);
  });
});

describe('wickets', () => {
  it('records the fall, credits the bowler and brings in the next batter', () => {
    const innings = live(play({ batRuns: 4 }, bowled));
    const squad = getFixture(1).first.squad;
    expect(innings.fallOfWickets).toEqual([{ wicket: 1, runs: 4, legalBalls: 2, batter: squad[0]!.name }]);
    expect(innings.bowling[0]!.wickets).toBe(1);
    expect(innings.striker).toBe(squad[2]!.name);
    expect(innings.batting[0]).toMatchObject({ isOut: true, dismissal: expect.stringMatching(/^b /) as string });
  });

  it('does not credit a run out to the bowler and can dismiss the non-striker', () => {
    const [opener, partner, third] = getFixture(1).first.squad.map((player) => player.name);
    const innings = live(play({ isWicket: true, dismissalType: 'run out', dismissedPlayer: partner!, fielder: 'Someone', batRuns: 1 }));
    expect(innings.bowling[0]!.wickets).toBe(0);
    expect(innings).toMatchObject({ wickets: 1, runs: 1 });
    expect([innings.striker, innings.nonStriker].sort()).toEqual([opener, third].sort());
  });

  it('awards a maiden only when the bowler concedes nothing', () => {
    expect(live(play(...times(5), { extraType: 'bye', extras: 1 })).bowling[0]!.maidens).toBe(1);
    expect(live(play(...times(5), { batRuns: 1 })).bowling[0]!.maidens).toBe(0);
  });
});

describe('innings and fixtures', () => {
  it('ends at ten wickets and sets the target', () => {
    const allOut = play({ batRuns: 6 }, ...times(10, bowled));
    expect(live(allOut)).toMatchObject({ isComplete: true, wickets: 10, runs: 6 });
    const second = live(bowl(allOut));
    expect(second).toMatchObject({ innings: 2, target: 7 });
    expect(getChase(second)).toEqual({ target: 7, runsRequired: 7, ballsRemaining: 119, requiredRunRate: 0.35 });
  });

  it('ends after 120 legal balls regardless of extras', () => {
    const state = play(wide, ...times(119));
    expect(live(state).isComplete).toBe(false);
    expect(live(bowl(state))).toMatchObject({ isComplete: true, legalBalls: 120 });
    expect(live(bowl(state)).overs).toHaveLength(20);
  });

  it('ends the chase as soon as the target is passed, then starts a new fixture', () => {
    const won = play(...times(10, bowled), { batRuns: 1 });
    expect(won.result).toMatchObject({ winner: getFixture(1).second.id, summary: expect.stringContaining('won by 10 wickets') as string });
    const next = bowl(won);
    expect(next).toMatchObject({ fixture: 2, result: null, lastSeq: 12 });
    expect(next.innings).toHaveLength(1);
    expect(next.innings[0]!.innings).toBe(3);
  });

  it('recognises a win on runs and a tie', () => {
    expect(play({ batRuns: 6 }, ...times(20, bowled)).result!.summary).toContain('won by 6 runs');
    expect(play(...times(20, bowled)).result!.summary).toBe('Match tied');
  });
});

describe('sequence handling', () => {
  it('ignores duplicates and refuses gaps', () => {
    const state = play({ batRuns: 4 }, { batRuns: 2 });
    const [first, second] = state.recentBalls as [Ball, Ball];
    expect(applyBall(state, second)).toBe(state);
    expect(applyBalls(createMatchState('demo'), [first, first, second])).toEqual(state);
    expect(() => applyBall(createMatchState('demo'), second)).toThrow(SequenceGapError);
  });

  it('never mutates the previous state', () => {
    const before = play({ batRuns: 1 });
    const copy = structuredClone(before);
    bowl(before, { batRuns: 6 });
    expect(before).toEqual(copy);
  });
});
