import type { CommentaryItem } from '@krikbuzz/shared';
import { memo } from 'react';
import { BallChip } from '@/components/scoreboard/BallChip';
import { ballPosition, ballTone, describeBall } from '@/utils/ball';
import { cn } from '@/utils/cn';

/** Boundaries and wickets stand out from the run of play. */
const BIG = { wicket: 'bg-linear-to-r from-danger/28 to-danger/5', six: 'bg-linear-to-r from-lime/22 to-lime/4', four: 'bg-linear-to-r from-pitch/22 to-pitch/4', extra: null, runs: null, dot: null };

export const CommentaryRow = memo(function CommentaryRow({ item: { ball, commentary } }: { item: CommentaryItem }) {
  const big = BIG[ballTone(ball)];
  return (
    <li className={cn('mx-2 flex gap-4 rounded-2xl px-3 sm:mx-3 sm:px-4', big ? ['my-1.5 py-4', big].join(' ') : 'py-2.5')}>
      <div className="flex w-10 shrink-0 flex-col items-center gap-1">
        <BallChip ball={ball} className="size-9" />
        <span className="text-xs text-muted tabular-nums">{ballPosition(ball)}</span>
      </div>
      <div className="min-w-0 text-sm">
        <p className="text-muted">{ball.bowler} to {ball.batsman}, <span className="font-semibold text-ink">{describeBall(ball)}</span></p>
        {commentary
          ? <p className={cn('mt-0.5 leading-relaxed', big ? 'font-display text-lg leading-snug font-semibold' : 'text-ink/90')}>{commentary.text}</p>
          : <p className="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-raised"><span className="sr-only">Commentary is on its way</span></p>}
      </div>
    </li>
  );
});
