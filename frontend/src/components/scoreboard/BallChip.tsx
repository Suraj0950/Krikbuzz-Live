import { ballLabel, type Ball } from '@krikbuzz/shared';
import { ballPosition, ballTone, describeBall, type BallTone } from '@/utils/ball';
import { cn } from '@/utils/cn';

const TONES: Record<BallTone, string> = {
  wicket: 'bg-danger text-night shadow-[0_0_18px_-3px_var(--color-danger)]',
  six: 'bg-lime text-night shadow-[0_0_18px_-3px_var(--color-lime)]',
  four: 'bg-pitch text-night shadow-[0_0_18px_-3px_var(--color-pitch)]',
  extra: 'bg-raised text-innings-1 ring-1 ring-inset ring-innings-1/50',
  runs: 'bg-white/10 text-ink ring-1 ring-inset ring-white/10',
  dot: 'bg-white/5 text-muted ring-1 ring-inset ring-white/8',
};

export function BallChip({ ball, className = 'size-10' }: { ball: Ball; className?: string }) {
  const label = ballLabel(ball);
  return (
    <span
      role="img"
      aria-label={`Ball ${ballPosition(ball)}: ${describeBall(ball)}`}
      title={`${ballPosition(ball)} · ${describeBall(ball)}`}
      className={cn('grid shrink-0 place-items-center rounded-full score-type font-bold', label.length > 2 ? 'text-sm' : 'text-lg', TONES[ballTone(ball)], className)}
    >
      {label}
    </span>
  );
}
