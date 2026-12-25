import { AnimatePresence, motion } from 'framer-motion';
import { momentOf, type Moment } from '@/hooks/useMoment';
import { useMatchStore } from '@/store/matchStore';

const NIGHT = 'var(--color-night)';
const CONFETTI = Array.from({ length: 44 }, (_, index) => ({
  left: (index * 37) % 100,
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

const PAPER = ['var(--color-white)', 'var(--color-lime)', 'var(--team)'];

const Confetti = () => (
  <>
    {CONFETTI.map(({ left, drift, spin, delay }, index) => (
      <motion.span key={left + index * 100} className="absolute -top-4 h-3.5 w-2 rounded-[1px]" style={{ left: `${left}%`, background: PAPER[index % PAPER.length] }}
        initial={{ y: 0, opacity: 1 }} animate={{ y: 560, x: drift, rotate: spin, opacity: [1, 1, 0] }} transition={{ delay, duration: 1.9, ease: 'easeIn' }} />
    ))}
  </>
);

const ribbon = { initial: { x: '-100%' }, animate: { x: 0 }, exit: { x: '100%' }, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } } as const;

/** Broadcast ribbon that crosses the outfield under the score for a boundary or a wicket, with confetti for the batting side. */
export function MomentRibbon({ moment }: { moment: Moment | null }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 left-1/2 w-screen -translate-x-1/2 overflow-hidden">
      <AnimatePresence>
        {moment && (
          <motion.div key={moment.seq} {...ribbon} className="absolute inset-x-0 bottom-4 flex h-20 items-center justify-center gap-4 px-6 text-night sm:gap-10 lg:h-24"
            style={{ background: `linear-gradient(90deg, transparent, ${moment.color} max(1.5rem, 22% - 5rem), ${moment.color} calc(100% - max(1.5rem, 22% - 5rem)), transparent)` }}>
            <svg viewBox="0 0 170 130" className="h-18 w-auto shrink-0 overflow-visible lg:h-24"><MomentArt kind={moment.kind} /></svg>
            <motion.p initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 380, damping: 18 }} className="score-type text-6xl leading-none font-black lg:text-8xl">{moment.word}</motion.p>
            <p className="max-w-32 text-sm leading-tight font-semibold sm:max-w-none sm:text-xl">{moment.player}</p>
          </motion.div>
        )}
        {moment && moment.kind !== 'wicket' && <motion.div key={`paper-${moment.seq}`} exit={{ opacity: 0 }} className="absolute inset-0"><Confetti /></motion.div>}
      </AnimatePresence>
    </div>
  );
}

/** The same news for the one-line score: a panel that covers its right half. */
export function MomentFlash({ moment }: { moment: Moment | null }) {
  return (
    <AnimatePresence>
      {moment && (
        <motion.div key={moment.seq} aria-hidden initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={ribbon.transition}
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-[52%] flex-col items-end justify-center pr-5 text-right text-night sm:w-1/2 sm:pr-8" style={{ background: `linear-gradient(90deg, transparent, ${moment.color} 45%)` }}>
          <p className="score-type text-4xl leading-none font-black sm:text-5xl">{moment.word}</p>
          <p className="mt-1 max-w-full truncate text-xs font-semibold sm:text-sm">{moment.player}</p>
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
