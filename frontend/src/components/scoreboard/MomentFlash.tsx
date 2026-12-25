import type { Ball } from '@krikbuzz/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useMatchStore } from '@/store/matchStore';
import { ballTone } from '@/utils/ball';
import { cn } from '@/utils/cn';

const SHOW_MS = 1900;

const MOMENTS = {
  four: { word: 'FOUR', color: 'var(--color-pitch)' },
  six: { word: 'SIX', color: 'var(--color-lime)' },
  wicket: { word: 'WICKET', color: 'var(--color-danger)' },
} as const;

type Moment = (typeof MOMENTS)[keyof typeof MOMENTS] & { seq: number; detail: string };

function momentOf(ball: Ball | null): Moment | null {
  const tone = ball && ballTone(ball);
  if (tone !== 'four' && tone !== 'six' && tone !== 'wicket') return null;
  return { ...MOMENTS[tone], seq: ball!.seq, detail: tone === 'wicket' ? ball!.dismissedPlayer! : ball!.batsman };
}

/** Broadcast-style graphic that sweeps across the score for a boundary or a wicket. */
export function MomentFlash({ isCompact = false }: { isCompact?: boolean }) {
  const liveBall = useMatchStore((store) => store.liveBall);
  const [hiddenSeq, setHiddenSeq] = useState(() => liveBall?.seq ?? 0);
  const moment = momentOf(liveBall);

  useEffect(() => {
    if (!liveBall) return;
    const timer = window.setTimeout(() => setHiddenSeq(liveBall.seq), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [liveBall]);

  return (
    <AnimatePresence>
      {moment && moment.seq > hiddenSeq && (
        <motion.div
          key={moment.seq}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-[46%] flex-col items-end justify-center pr-4 sm:w-1/2 sm:pr-10"
          style={{ background: `linear-gradient(100deg, transparent, color-mix(in oklab, ${moment.color} 97%, transparent) 42%)`, clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 0 100%)' }}
          initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.38, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <motion.span initial={{ scale: 1.35, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.16, duration: 0.25 }}
            className={cn('font-display leading-none font-bold text-night', isCompact ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-7xl')}>{moment.word}</motion.span>
          <span className="mt-1 max-w-full truncate text-xs font-semibold text-night sm:text-base">{moment.detail}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Speaks only the moments that matter; announcing every ball would drown a screen reader. */
export function ScoreAnnouncer() {
  const liveBall = useMatchStore((store) => store.liveBall);
  const innings = useMatchStore((store) => store.state?.innings.at(-1));
  const moment = momentOf(liveBall);
  return (
    <p aria-live="polite" className="sr-only">
      {moment && innings && `${moment.word}, ${moment.detail}. ${innings.runs} for ${innings.wickets}.`}
    </p>
  );
}
