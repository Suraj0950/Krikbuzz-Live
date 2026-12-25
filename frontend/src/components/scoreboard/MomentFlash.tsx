import { AnimatePresence, motion } from 'framer-motion';
import { momentOf, type Moment } from '@/hooks/useMoment';
import { useMatchStore } from '@/store/matchStore';
import { cn } from '@/utils/cn';

const NIGHT = 'var(--color-night)';
const CONFETTI = Array.from({ length: 30 }, (_, index) => ({
  left: 42 + ((index * 37) % 58),
  drift: ((index * 29) % 120) - 60,
  spin: 180 + ((index * 71) % 420),
  delay: (index % 10) * 0.05,
}));

const Ball = () => (
  <>
    <circle r="13" fill={NIGHT} />
    <path d="M-4-12c4 8 4 16 0 24M4-12c-4 8-4 16 0 24" fill="none" stroke="currentColor" strokeWidth="1.8" />
  </>
);

/** A six sails over the rope, a four races to it, and a wicket breaks the stumps. */
function MomentArt({ kind }: { kind: Moment['kind'] }) {
  if (kind === 'wicket') {
    return (
      <g fill="none" stroke={NIGHT} strokeLinecap="round" strokeWidth="9">
        <path d="M62 112V42" />
        <motion.path d="M84 112V42" initial={{ rotate: 0 }} animate={{ rotate: 24, x: 10, y: -4 }} transition={{ delay: 0.3, duration: 0.45, ease: 'easeOut' }} />
        <motion.path d="M106 112V42" initial={{ rotate: 0 }} animate={{ rotate: 46, x: 28, y: 4 }} transition={{ delay: 0.3, duration: 0.5, ease: 'easeOut' }} />
        <g strokeWidth="6">
          <motion.path d="M64 33h16" animate={{ rotate: -140, x: -26, y: -20 }} transition={{ delay: 0.3, duration: 0.7, ease: 'easeOut' }} />
          <motion.path d="M88 33h16" animate={{ rotate: 200, x: 22, y: -26 }} transition={{ delay: 0.3, duration: 0.7, ease: 'easeOut' }} />
        </g>
        <motion.g stroke="none" className="text-danger" initial={{ x: -10, y: 104 }} animate={{ x: [-10, 60, 34], y: [104, 74, 104] }} transition={{ duration: 0.75, times: [0, 0.4, 1] }}><Ball /></motion.g>
      </g>
    );
  }
  const path = kind === 'six' ? { x: [8, 74, 146], y: [112, 18, 30] } : { x: [8, 78, 146], y: [96, 96, 96] };
  const trail = kind === 'six' ? 'M8 112Q62-16 146 30' : 'M8 96h138M30 80h70M44 112h60';
  return (
    <>
      <motion.path d={trail} fill="none" stroke={NIGHT} strokeWidth="5" strokeLinecap="round" opacity="0.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.15, duration: 0.6, ease: 'easeOut' }} />
      <motion.g className={kind === 'six' ? 'text-lime' : 'text-pitch'} initial={{ x: path.x[0], y: path.y[0] }} animate={path} transition={{ delay: 0.15, duration: 0.65, ease: 'easeOut' }}><Ball /></motion.g>
    </>
  );
}

const PAPER = ['var(--color-white)', NIGHT, 'var(--team)'];

const Confetti = () => (
  <>
    {CONFETTI.map(({ left, drift, spin, delay }, index) => (
      <motion.span key={left + index * 100} className="absolute -top-4 h-3.5 w-2 rounded-[1px]" style={{ left: `${left}%`, background: PAPER[index % PAPER.length] }}
        initial={{ y: 0, opacity: 1 }} animate={{ y: 420, x: drift, rotate: spin, opacity: [1, 1, 0] }} transition={{ delay, duration: 1.7, ease: 'easeIn' }} />
    ))}
  </>
);

/** Broadcast graphic that sweeps in for a boundary or a wicket. It covers the fielding side, never the score. */
export function MomentFlash({ moment, isCompact = false }: { moment: Moment | null; isCompact?: boolean }) {
  return (
    <AnimatePresence>
      {moment && (
        <motion.div key={moment.seq} aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden" exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <motion.div
            className={cn('absolute right-0 bottom-0 flex items-center justify-end gap-6 pr-4', isCompact ? 'top-0 w-[46%] sm:w-1/2 sm:pr-8' : 'h-22 w-full sm:pr-6 lg:h-full lg:w-[48%] lg:pr-[max(2rem,calc(50vw-38rem))]')}
            style={{ background: moment.color, clipPath: 'polygon(14% 0, 100% 0, 100% 100%, 0 100%)' }}
            initial={{ x: '100%' }} animate={{ x: 0 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {!isCompact && <svg viewBox="0 0 170 130" className="hidden h-40 w-auto shrink-0 overflow-visible xl:block"><MomentArt kind={moment.kind} /></svg>}
            <div className="min-w-0 text-right text-night">
              <motion.p initial={{ scale: 1.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.18, type: 'spring', stiffness: 380, damping: 20 }}
                className={cn('origin-right score-type leading-none font-black', isCompact ? 'text-3xl sm:text-5xl' : cn('text-5xl lg:text-8xl', moment.kind !== 'wicket' && 'xl:text-9xl'))}>{moment.word}</motion.p>
              <p className={cn('mt-1 truncate font-semibold', isCompact ? 'text-xs sm:text-sm' : 'text-sm lg:text-xl')}>{moment.player}</p>
            </div>
          </motion.div>
          {!isCompact && moment.kind !== 'wicket' && <Confetti />}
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
      {moment && innings && `${moment.word}, ${moment.player}. ${innings.runs} for ${innings.wickets}.`}
    </p>
  );
}
