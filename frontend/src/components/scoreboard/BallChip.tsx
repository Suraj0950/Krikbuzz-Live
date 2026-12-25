import { ballLabel, type Ball } from '@krikbuzz/shared';
import { ballPosition, ballTone, describeBall, type BallTone } from '@/utils/ball';
import { cn } from '@/utils/cn';

const TONES: Record<BallTone, string> = {
  wicket: 'bg-danger text-night',
  six: 'bg-lime text-night',
  four: 'bg-pitch text-night',
  extra: 'bg-raised text-innings-1 ring-1 ring-inset ring-innings-1/50',
  runs: 'bg-raised text-ink ring-1 ring-inset ring-line',
  dot: 'bg-raised text-muted ring-1 ring-inset ring-line',
};

export function BallChip({ ball, className = 'size-10' }: { ball: Ball; className?: string }) {
  const label = ballLabel(ball);
  return (
    <span
      role="img"
      aria-label={`Ball ${ballPosition(ball)}: ${describeBall(ball)}`}
      title={`${ballPosition(ball)} · ${describeBall(ball)}`}
      className={cn('grid shrink-0 place-items-center rounded-full font-display font-bold', label.length > 2 ? 'text-xs' : 'text-sm', TONES[ballTone(ball)], className)}
    >
      {label}
    </span>
  );
}
