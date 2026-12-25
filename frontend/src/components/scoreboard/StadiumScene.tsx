import { getTeam } from '@krikbuzz/shared';
import { memo, useEffect, useRef } from 'react';
import { cn } from '@/utils/cn';
import { drawStadium } from './drawStadium';

/** Scattered by fixed strides, so every render keeps the same cameras. */
const CAMERAS = Array.from({ length: 16 }, (_, index) => ({ left: (index * 27.7 + 4) % 100, top: 36 + ((index * 5.3) % 17), delay: (index * 0.83) % 5 }));

interface StadiumSceneProps {
  teamId: string;
  /** Colour that washes over the ground while a boundary or a wicket is being celebrated. */
  flash?: string | null;
  className?: string;
}

/** Full-width backdrop behind the live score. Purely decorative, and only redrawn when the team or the width changes. */
export const StadiumScene = memo(function StadiumScene({ teamId, flash = null, className }: StadiumSceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const { color, accent } = getTeam(teamId);
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => drawStadium(element, color, accent));
    };
    paint();
    window.addEventListener('resize', paint);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', paint);
    };
  }, [teamId]);

  return (
    <div aria-hidden className={cn('pointer-events-none absolute left-1/2 -z-10 h-[51rem] w-screen -translate-x-1/2 overflow-hidden mask-b-from-55%', className)}>
      <canvas ref={canvas} className="size-full" />
      {CAMERAS.map(({ left, top, delay }) => (
        <span key={left} className="absolute size-1 animate-camera-flash max-sm:nth-[n+8]:hidden rounded-full bg-white shadow-[0_0_14px_5px_rgb(255_255_255/0.75)]" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }} />
      ))}
      <div className="absolute inset-0 transition-opacity duration-500" style={{ opacity: flash ? 1 : 0, background: `radial-gradient(60% 60% at 50% 45%, color-mix(in oklab, ${flash ?? 'transparent'} 45%, transparent), transparent)` }} />
    </div>
  );
});
