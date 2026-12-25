import { BALLS_PER_OVER, OVERS_PER_INNINGS, PREDICTION_BUCKETS, PREDICTION_POINTS } from '../constants/index';
import type { MatchState, PredictionBucket } from '../types/index';
import { isFirstInnings } from './fixtures';

export interface OverRef {
  innings: number;
  over: number;
}

export function bucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  return runs <= 10 ? '6-10' : '11+';
}

export function scorePrediction(predicted: PredictionBucket, actual: PredictionBucket): number {
  const distance = Math.abs(PREDICTION_BUCKETS.indexOf(predicted) - PREDICTION_BUCKETS.indexOf(actual));
  if (distance === 0) return PREDICTION_POINTS.exact;
  return distance === 1 ? PREDICTION_POINTS.adjacent : PREDICTION_POINTS.miss;
}

export function compareOvers(a: OverRef, b: OverRef): number {
  return a.innings - b.innings || a.over - b.over;
}

/** The earliest over whose first delivery has not been bowled yet. */
export function nextOpenOver(state: MatchState): OverRef {
  const current = state.innings.at(-1);
  if (!current) return { innings: 1, over: 0 };
  if (current.isComplete) return { innings: current.innings + 1, over: 0 };
  const { over, deliveries } = current.currentOver;
  if (deliveries === 0) return { innings: current.innings, over };
  return over + 1 < OVERS_PER_INNINGS
    ? { innings: current.innings, over: over + 1 }
    : { innings: current.innings + 1, over: 0 };
}

/** Legal balls left before `nextOpenOver` can start; 0 means its first ball is due next. */
export function legalBallsUntilLock(state: MatchState): number {
  const current = state.innings.at(-1);
  if (!current || current.isComplete || current.currentOver.deliveries === 0) return 0;
  return BALLS_PER_OVER - (current.legalBalls % BALLS_PER_OVER);
}

export function describeOver({ innings, over }: OverRef): string {
  return `${isFirstInnings(innings) ? '1st' : '2nd'} innings, over ${over + 1}`;
}
