import type { Ball } from '@krikbuzz/shared';

export type BallTone = 'wicket' | 'six' | 'four' | 'extra' | 'runs' | 'dot';

export function ballTone(ball: Ball): BallTone {
  if (ball.isWicket) return 'wicket';
  if (ball.batRuns === 6) return 'six';
  if (ball.batRuns === 4) return 'four';
  if (ball.extraType) return 'extra';
  return ball.runs > 0 ? 'runs' : 'dot';
}

/** "12.3": completed overs and the ball within the over. */
export const ballPosition = (ball: Ball): string => `${ball.over}.${ball.ball}`;

export function describeBall(ball: Ball): string {
  if (ball.isWicket) return `Wicket, ${ball.dismissedPlayer} ${ball.dismissalType}`;
  const names = { wide: 'wide', noball: 'no-ball', bye: 'byes', legbye: 'leg-byes' };
  const runs = ball.runs === 0 ? 'no run' : `${ball.runs} ${ball.runs === 1 ? 'run' : 'runs'}`;
  return ball.extraType ? `${runs}, ${names[ball.extraType]}` : runs;
}
