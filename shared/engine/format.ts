import { BALLS_PER_INNINGS, BALLS_PER_OVER } from '../constants/index';
import type { Ball, InningsState } from '../types/index';

/** Overs are derived from an integer count of legal balls, never from decimal arithmetic. */
export function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / BALLS_PER_OVER)}.${legalBalls % BALLS_PER_OVER}`;
}

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export function runRate(runs: number, legalBalls: number): number {
  return legalBalls === 0 ? 0 : round2((runs * BALLS_PER_OVER) / legalBalls);
}

export function strikeRate(runs: number, balls: number): number {
  return balls === 0 ? 0 : round2((runs * 100) / balls);
}

export interface Chase {
  target: number;
  runsRequired: number;
  ballsRemaining: number;
  requiredRunRate: number;
}

export function getChase(innings: InningsState): Chase | null {
  if (innings.target === null) return null;
  const runsRequired = Math.max(0, innings.target - innings.runs);
  const ballsRemaining = BALLS_PER_INNINGS - innings.legalBalls;
  return {
    target: innings.target,
    runsRequired,
    ballsRemaining,
    requiredRunRate: runRate(runsRequired, ballsRemaining),
  };
}

/** Straight-line projection at the current run rate. */
export function projectedTotal(innings: InningsState): number | null {
  if (innings.legalBalls === 0) return null;
  return Math.round((innings.runs * BALLS_PER_INNINGS) / innings.legalBalls);
}

/** Broadcast-style shorthand: 4, 6, W, •, 1wd, 5nb, 2lb. */
export function ballLabel(ball: Ball): string {
  if (ball.isWicket) return ball.runs > 0 ? `${ball.runs}W` : 'W';
  switch (ball.extraType) {
    case 'wide':
      return ball.runs > 1 ? `${ball.runs}wd` : 'wd';
    case 'noball':
      return ball.runs > 1 ? `${ball.runs}nb` : 'nb';
    case 'bye':
      return `${ball.runs}b`;
    case 'legbye':
      return `${ball.runs}lb`;
    default:
      return ball.runs === 0 ? '•' : String(ball.runs);
  }
}
