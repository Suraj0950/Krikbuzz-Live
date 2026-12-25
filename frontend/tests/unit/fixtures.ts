import { getFixture, type Ball } from '@krikbuzz/shared';

const { first, second } = getFixture(1);

/** Opening deliveries of match 1: every ball is a dot unless overridden, so strike never changes mid-over. */
export const ball = (seq: number, overrides: Partial<Ball> = {}): Ball => ({
  matchId: 'demo', seq, innings: 1, fixture: 1, over: 0, ball: seq, runs: 0, batRuns: 0, extras: 0, extraType: null,
  isLegal: true, isFreeHit: false, isWicket: false, dismissalType: null, dismissedPlayer: null, fielder: null,
  batsman: first.squad[0]!.name, nonStriker: first.squad[1]!.name, bowler: second.squad[10]!.name,
  battingTeam: first.id, bowlingTeam: second.id, timestamp: '2026-01-01T00:00:00.000Z', ...overrides,
});
