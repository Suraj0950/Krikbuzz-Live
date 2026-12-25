import type { CommentaryItem } from '@krikbuzz/shared';
import { memo } from 'react';
import { BallChip } from '@/components/scoreboard/BallChip';
import { ballPosition, ballTone, describeBall } from '@/utils/ball';
import { cn } from '@/utils/cn';

const EMPHASIS = { wicket: 'bg-danger/8', six: 'bg-lime/6', four: 'bg-pitch/6', extra: '', runs: '', dot: '' };

export const CommentaryRow = memo(function CommentaryRow({ item: { ball, commentary } }: { item: CommentaryItem }) {
  return (
    <li className={cn('flex gap-3.5 px-4 py-3.5 sm:px-5', EMPHASIS[ballTone(ball)])}>
      <div className="flex w-10 shrink-0 flex-col items-center gap-1">
        <BallChip ball={ball} className="size-9" />
        <span className="text-xs text-muted tabular-nums">{ballPosition(ball)}</span>
      </div>
      <div className="min-w-0 text-sm">
        <p className="text-muted">{ball.bowler} to {ball.batsman}, <span className="font-semibold text-ink">{describeBall(ball)}</span></p>
        {commentary
          ? <p className="mt-0.5 leading-relaxed text-ink/90">{commentary.text}</p>
          : <p className="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-raised"><span className="sr-only">Commentary is on its way</span></p>}
      </div>
    </li>
  );
});
