import {
  BALLS_PER_INNINGS,
  BALLS_PER_OVER,
  MAX_OVERS_PER_BOWLER,
  getChase,
  getTeam,
  prepareNextDelivery,
  type Ball,
  type DismissalType,
  type ExtraType,
  type InningsState,
  type MatchState,
  type Player,
  type SimulatedOutcome,
} from '@krikbuzz/shared';

export type Rng = () => number;

type OutcomeKind = 'dot' | 'one' | 'two' | 'three' | 'four' | 'six' | 'wicket' | ExtraType;

const BASE_WEIGHTS: Record<OutcomeKind, number> = {
  dot: 34, one: 34, two: 8, three: 0.6, four: 11.5, six: 5, wicket: 4.6, wide: 3.6, noball: 0.7, bye: 0.6, legbye: 1.4,
};

const BAT_RUNS: Partial<Record<OutcomeKind, number>> = { one: 1, two: 2, three: 3, four: 4, six: 6 };

const FORCED: Record<Exclude<SimulatedOutcome, 'random'>, OutcomeKind> = {
  dot: 'dot', single: 'one', four: 'four', six: 'six', wicket: 'wicket', wide: 'wide', noball: 'noball',
};

function pickWeighted<T>(rng: Rng, options: readonly (readonly [T, number])[]): T {
  const total = options.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * total;
  for (const [value, weight] of options) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return options.at(-1)![0];
}

/**
 * Keeps the bowler through an over. For a new over, picks among the three eligible bowlers
 * with most overs left, which guarantees the innings never runs out of legal options.
 */
function chooseBowler(innings: InningsState, rng: Rng): Player {
  const squad = getTeam(innings.bowlingTeam).squad;
  if (innings.currentOver.deliveries > 0) return squad.find((player) => player.name === innings.bowler)!;

  const oversLeft = (player: Player): number => {
    const balls = innings.bowling.find((line) => line.name === player.name)?.legalBalls ?? 0;
    return MAX_OVERS_PER_BOWLER - Math.ceil(balls / BALLS_PER_OVER);
  };
  const candidates = squad
    .filter((player) => player.bowling > 0 && player.name !== innings.bowler && oversLeft(player) > 0)
    .sort((a, b) => oversLeft(b) - oversLeft(a) || b.bowling - a.bowling)
    .slice(0, 3);
  return pickWeighted(rng, candidates.map((player) => [player, player.bowling * oversLeft(player)] as const));
}

function outcomeWeights(innings: InningsState, batter: Player, bowler: Player): Record<OutcomeKind, number> {
  const weights = { ...BASE_WEIGHTS };
  const edge = batter.batting - bowler.bowling * 0.8;
  const over = Math.floor(innings.legalBalls / BALLS_PER_OVER);
  const phase = over < 6 ? 1.15 : over >= 16 ? 1.45 : 0.9;
  const chase = getChase(innings);
  const pressure = chase ? Math.min(1.35, Math.max(0.8, chase.requiredRunRate / 8.5)) : 1;
  const aggression = phase * pressure;

  weights.four *= aggression * (1 + edge);
  weights.six *= aggression * aggression * (1 + edge * 1.4);
  weights.dot *= (1 - edge * 0.35) / Math.sqrt(aggression);
  weights.wicket *= Math.sqrt(aggression) * Math.max(0.45, 1 - edge * 1.1);
  return weights;
}

const pickFielder = (innings: InningsState, rng: Rng): string => {
  const squad = getTeam(innings.bowlingTeam).squad;
  return squad[Math.floor(rng() * squad.length)]!.name;
};

const keeperOf = (innings: InningsState): string =>
  getTeam(innings.bowlingTeam).squad.find((player) => player.role === 'keeper')!.name;

function dismissal(
  innings: InningsState,
  bowler: Player,
  rng: Rng,
): Pick<Ball, 'dismissalType' | 'dismissedPlayer' | 'fielder' | 'batRuns'> {
  // Only a run out is possible on a free hit.
  const type = innings.isFreeHit
    ? 'run out'
    : pickWeighted<DismissalType>(rng, [
        ['caught', 58], ['bowled', 20], ['lbw', 11], ['run out', 6], ['stumped', 4], ['hit wicket', 0.4],
      ]);
  const striker = innings.striker!;
  if (type === 'run out') {
    return {
      dismissalType: type,
      dismissedPlayer: rng() < 0.55 ? striker : innings.nonStriker!,
      fielder: pickFielder(innings, rng),
      batRuns: rng() < 0.4 ? 1 : 0,
    };
  }
  const fielder =
    type === 'stumped' ? keeperOf(innings)
    : type !== 'caught' ? null
    : rng() < 0.2 ? keeperOf(innings)
    : rng() < 0.05 ? bowler.name
    : pickFielder(innings, rng);
  return { dismissalType: type, dismissedPlayer: striker, fielder, batRuns: 0 };
}

/** Produces the next delivery. Pure apart from `rng` and `now`; the scoring rules live in the shared engine. */
export function generateBall(
  current: MatchState,
  rng: Rng = Math.random,
  outcome: SimulatedOutcome = 'random',
  now: Date = new Date(),
): Ball {
  const state = prepareNextDelivery(current);
  const innings = state.innings.at(-1)!;
  if (innings.legalBalls >= BALLS_PER_INNINGS) throw new Error('Innings is already complete');

  const batter = getTeam(innings.battingTeam).squad.find((player) => player.name === innings.striker)!;
  const bowler = chooseBowler(innings, rng);
  const kind =
    outcome === 'random'
      ? pickWeighted(rng, Object.entries(outcomeWeights(innings, batter, bowler)) as [OutcomeKind, number][])
      : FORCED[outcome];

  const ball: Ball = {
    matchId: state.matchId,
    seq: state.lastSeq + 1,
    innings: innings.innings,
    fixture: state.fixture,
    over: Math.floor(innings.legalBalls / BALLS_PER_OVER),
    ball: (innings.legalBalls % BALLS_PER_OVER) + 1,
    runs: 0,
    batRuns: BAT_RUNS[kind] ?? 0,
    extras: 0,
    extraType: null,
    isLegal: true,
    isFreeHit: innings.isFreeHit,
    isWicket: false,
    dismissalType: null,
    dismissedPlayer: null,
    fielder: null,
    batsman: batter.name,
    nonStriker: innings.nonStriker!,
    bowler: bowler.name,
    battingTeam: innings.battingTeam,
    bowlingTeam: innings.bowlingTeam,
    timestamp: now.toISOString(),
  };

  switch (kind) {
    case 'wicket':
      Object.assign(ball, dismissal(innings, bowler, rng), { isWicket: true });
      break;
    case 'wide':
      ball.extraType = 'wide';
      ball.isLegal = false;
      ball.extras = pickWeighted(rng, [[1, 90], [2, 6], [5, 4]]);
      break;
    case 'noball':
      ball.extraType = 'noball';
      ball.isLegal = false;
      ball.extras = 1;
      ball.batRuns = pickWeighted(rng, [[0, 45], [1, 30], [2, 6], [4, 12], [6, 7]]);
      break;
    case 'bye':
    case 'legbye':
      ball.extraType = kind;
      ball.extras = pickWeighted(rng, [[1, 82], [2, 8], [4, 10]]);
      break;
  }
  ball.runs = ball.batRuns + ball.extras;
  return ball;
}
