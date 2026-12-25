import { BALLS_PER_INNINGS, BALLS_PER_OVER, MAX_WICKETS, RECENT_BALLS } from '../constants/index';
import { getTeam } from '../constants/teams';
import type { Ball, BatterLine, BowlerLine, FixtureResult, InningsState, MatchState } from '../types/index';
import { getFixture, isFirstInnings } from './fixtures';

export class SequenceGapError extends Error {
  constructor(
    readonly expected: number,
    readonly received: number,
  ) {
    super(`Sequence gap: expected ${expected}, received ${received}`);
    this.name = 'SequenceGapError';
  }
}

export function createMatchState(matchId: string): MatchState {
  return { matchId, lastSeq: 0, fixture: 0, innings: [], result: null, recentBalls: [] };
}

function newBatter(name: string, position: number): BatterLine {
  return { name, position, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissal: null };
}

export function createInnings(innings: number, fixtureNumber: number, target: number | null): InningsState {
  const fixture = getFixture(fixtureNumber);
  const [batting, bowling] = isFirstInnings(innings)
    ? [fixture.first, fixture.second]
    : [fixture.second, fixture.first];
  const opener = batting.squad[0]!.name;
  const partner = batting.squad[1]!.name;
  return {
    innings,
    battingTeam: batting.id,
    bowlingTeam: bowling.id,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    batting: [newBatter(opener, 1), newBatter(partner, 2)],
    bowling: [],
    fallOfWickets: [],
    striker: opener,
    nonStriker: partner,
    bowler: null,
    partnership: { runs: 0, balls: 0 },
    currentOver: { over: 0, runs: 0, wickets: 0, bowlerRuns: 0, deliveries: 0 },
    overs: [],
    isFreeHit: false,
    target,
    isComplete: false,
  };
}

/**
 * The state in which the next delivery will be bowled: the live innings, or a freshly opened
 * one when the previous innings (or the whole fixture) has finished.
 */
export function prepareNextDelivery(state: MatchState): MatchState {
  const current = state.innings.at(-1);
  if (current && !current.isComplete) return state;

  const innings = (current?.innings ?? 0) + 1;
  if (isFirstInnings(innings)) {
    const fixture = state.fixture + 1;
    return { ...state, fixture, result: null, innings: [createInnings(innings, fixture, null)] };
  }
  return { ...state, innings: [current!, createInnings(innings, state.fixture, current!.runs + 1)] };
}

function dismissalText(ball: Ball): string {
  switch (ball.dismissalType) {
    case 'caught':
      return ball.fielder === ball.bowler ? `c & b ${ball.bowler}` : `c ${ball.fielder} b ${ball.bowler}`;
    case 'stumped':
      return `st ${ball.fielder} b ${ball.bowler}`;
    case 'run out':
      return `run out (${ball.fielder})`;
    case 'lbw':
      return `lbw b ${ball.bowler}`;
    case 'hit wicket':
      return `hit wicket b ${ball.bowler}`;
    default:
      return `b ${ball.bowler}`;
  }
}

function swapStrike(innings: InningsState): void {
  [innings.striker, innings.nonStriker] = [innings.nonStriker, innings.striker];
}

/** Runs the batters physically ran, which decides who is on strike next. */
function runsCrossed(ball: Ball): number {
  if (ball.extraType === 'wide') return ball.runs - 1;
  if (ball.extraType === 'noball') return ball.batRuns;
  return ball.runs;
}

function applyExtras(innings: InningsState, ball: Ball): void {
  if (!ball.extraType) return;
  const key = ({ wide: 'wides', noball: 'noBalls', bye: 'byes', legbye: 'legByes' } as const)[ball.extraType];
  innings.extras[key] += ball.extras;
  innings.extras.total += ball.extras;
}

function applyBatting(innings: InningsState, ball: Ball): void {
  const batter = innings.batting.find((line) => line.name === ball.batsman);
  if (!batter) throw new Error(`Batter ${ball.batsman} is not at the crease (seq ${ball.seq})`);
  batter.runs += ball.batRuns;
  // A wide is not a ball faced; a no-ball is.
  if (ball.extraType !== 'wide') batter.balls += 1;
  if (ball.batRuns === 4) batter.fours += 1;
  if (ball.batRuns === 6) batter.sixes += 1;
}

function applyBowling(innings: InningsState, ball: Ball): number {
  let bowler = innings.bowling.find((line) => line.name === ball.bowler);
  if (!bowler) {
    bowler = { name: ball.bowler, legalBalls: 0, runs: 0, wickets: 0, maidens: 0, dots: 0, wides: 0, noBalls: 0 };
    innings.bowling.push(bowler);
  }
  // Byes and leg-byes are not charged to the bowler.
  const conceded = ball.extraType === 'bye' || ball.extraType === 'legbye' ? 0 : ball.runs;
  bowler.runs += conceded;
  if (ball.isLegal) bowler.legalBalls += 1;
  if (ball.isLegal && conceded === 0) bowler.dots += 1;
  if (ball.extraType === 'wide') bowler.wides += 1;
  if (ball.extraType === 'noball') bowler.noBalls += 1;
  if (ball.isWicket && ball.dismissalType !== 'run out') bowler.wickets += 1;
  return conceded;
}

function applyWicket(innings: InningsState, ball: Ball): void {
  const outName = ball.dismissedPlayer ?? ball.batsman;
  const out = innings.batting.find((line) => line.name === outName);
  if (!out) throw new Error(`Dismissed player ${outName} is not at the crease (seq ${ball.seq})`);
  out.isOut = true;
  out.dismissal = dismissalText(ball);
  innings.wickets += 1;
  innings.fallOfWickets.push({
    wicket: innings.wickets,
    runs: innings.runs,
    legalBalls: innings.legalBalls,
    batter: outName,
  });
  innings.partnership = { runs: 0, balls: 0 };

  const next = getTeam(innings.battingTeam).squad[innings.batting.length];
  const incoming = next && innings.wickets < MAX_WICKETS ? next.name : null;
  if (incoming) innings.batting.push(newBatter(incoming, innings.batting.length + 1));
  if (innings.striker === outName) innings.striker = incoming;
  else innings.nonStriker = incoming;
}

function closeOver(innings: InningsState, ball: Ball, isFullOver: boolean): void {
  const { over, runs, wickets, bowlerRuns } = innings.currentOver;
  innings.overs.push({ over, runs, wickets, bowler: ball.bowler });
  if (!isFullOver) return;
  if (bowlerRuns === 0) innings.bowling.find((line) => line.name === ball.bowler)!.maidens += 1;
  innings.currentOver = { over: over + 1, runs: 0, wickets: 0, bowlerRuns: 0, deliveries: 0 };
  swapStrike(innings);
}

function applyToInnings(innings: InningsState, ball: Ball): void {
  innings.runs += ball.runs;
  if (ball.isLegal) innings.legalBalls += 1;
  innings.bowler = ball.bowler;
  innings.partnership.runs += ball.runs;
  if (ball.isLegal) innings.partnership.balls += 1;

  applyExtras(innings, ball);
  applyBatting(innings, ball);
  const conceded = applyBowling(innings, ball);

  innings.currentOver.runs += ball.runs;
  innings.currentOver.bowlerRuns += conceded;
  innings.currentOver.deliveries += 1;
  if (ball.isWicket) innings.currentOver.wickets += 1;

  // On a run out the batters had crossed for the run they were attempting.
  const crossings = runsCrossed(ball) + (ball.dismissalType === 'run out' ? 1 : 0);
  if (crossings % 2 === 1) swapStrike(innings);
  if (ball.isWicket) applyWicket(innings, ball);

  // A free hit stands until a legal delivery is bowled.
  innings.isFreeHit = ball.extraType === 'noball' || (innings.isFreeHit && !ball.isLegal);

  innings.isComplete =
    innings.wickets >= MAX_WICKETS ||
    innings.legalBalls >= BALLS_PER_INNINGS ||
    (innings.target !== null && innings.runs >= innings.target);

  const isFullOver = ball.isLegal && innings.legalBalls % BALLS_PER_OVER === 0;
  if (isFullOver || innings.isComplete) closeOver(innings, ball, isFullOver);
}

function pickPlayerOfTheMatch(innings: InningsState[]): string {
  const impact = new Map<string, number>();
  const add = (name: string, points: number) => impact.set(name, (impact.get(name) ?? 0) + points);
  for (const { batting, bowling } of innings) {
    batting.forEach((line: BatterLine) => add(line.name, line.runs));
    bowling.forEach((line: BowlerLine) => add(line.name, line.wickets * 22 + line.maidens * 8));
  }
  return [...impact].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
}

const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

function decideResult(first: InningsState, second: InningsState): FixtureResult {
  const playerOfTheMatch = pickPlayerOfTheMatch([first, second]);
  if (second.runs === first.runs) return { winner: null, summary: 'Match tied', playerOfTheMatch };
  const chased = second.runs > first.runs;
  const winner = chased ? second.battingTeam : first.battingTeam;
  const margin = chased
    ? plural(MAX_WICKETS - second.wickets, 'wicket')
    : plural(first.runs - second.runs, 'run');
  return { winner, summary: `${getTeam(winner).name} won by ${margin}`, playerOfTheMatch };
}

function mutate(state: MatchState, ball: Ball): MatchState {
  if (ball.seq !== state.lastSeq + 1) throw new SequenceGapError(state.lastSeq + 1, ball.seq);
  const next = prepareNextDelivery(state);
  const innings = next.innings.at(-1)!;
  if (innings.innings !== ball.innings) {
    throw new Error(`Ball ${ball.seq} belongs to innings ${ball.innings}, expected ${innings.innings}`);
  }
  applyToInnings(innings, ball);
  next.lastSeq = ball.seq;
  next.recentBalls = [...next.recentBalls, ball].slice(-RECENT_BALLS);
  if (innings.isComplete && next.innings.length === 2) next.result = decideResult(next.innings[0]!, innings);
  return next;
}

/**
 * Pure reducer: folds one delivery into the match. Already-applied deliveries are ignored, so
 * applying a stream with duplicates is safe; a gap throws because the score would be wrong.
 */
export function applyBall(state: MatchState, ball: Ball): MatchState {
  return ball.seq <= state.lastSeq ? state : mutate(structuredClone(state), ball);
}

/** Folds many deliveries, cloning the starting state once. */
export function applyBalls(state: MatchState, balls: readonly Ball[]): MatchState {
  let next: MatchState | null = null;
  for (const ball of balls) {
    const base: MatchState = next ?? state;
    if (ball.seq <= base.lastSeq) continue;
    next = mutate(next ?? structuredClone(state), ball);
  }
  return next ?? state;
}

/** Rebuilds a fixture purely from its stored deliveries, independent of any saved snapshot. */
export function rebuildFixture(matchId: string, balls: readonly Ball[]): MatchState {
  const first = balls[0];
  if (!first) return createMatchState(matchId);
  const opening: MatchState = {
    ...createMatchState(matchId),
    lastSeq: first.seq - 1,
    fixture: first.fixture,
    innings: [createInnings(first.innings, first.fixture, null)],
  };
  return applyBalls(opening, balls);
}
