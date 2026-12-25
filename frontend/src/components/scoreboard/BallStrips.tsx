import type { Ball, InningsState } from '@krikbuzz/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { BallChip } from './BallChip';

const enter = { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 }, transition: { type: 'spring', stiffness: 420, damping: 24 } } as const;

export function LastSixBalls({ balls }: { balls: Ball[] }) {
  return (
    <div>
      <h3 className="mb-2.5 font-sans text-sm font-medium text-muted">Last six balls</h3>
      <ol className="flex min-h-10 gap-2">
        <AnimatePresence initial={false} mode="popLayout">
          {balls.slice(-6).map((ball) => (
            <motion.li key={ball.seq} layout {...enter}><BallChip ball={ball} /></motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </div>
  );
}

/** The current over as six slots that fill up; extras add a chip without using a slot. */
export function ThisOver({ innings, balls }: { innings: InningsState; balls: Ball[] }) {
  const { over, runs } = innings.currentOver;
  const bowled = balls.filter((ball) => ball.innings === innings.innings && ball.over === over);
  const remaining = innings.isComplete ? 0 : 6 - bowled.filter((ball) => ball.isLegal).length;
  return (
    <div>
      <h3 className="mb-2.5 font-sans text-sm font-medium text-muted">
        Over {over + 1}: <span className="text-ink">{runs} {runs === 1 ? 'run' : 'runs'}</span>
      </h3>
      <ol className="flex min-h-10 flex-wrap gap-2">
        {bowled.map((ball) => <motion.li key={ball.seq} {...enter}><BallChip ball={ball} /></motion.li>)}
        {Array.from({ length: remaining }, (_, index) => (
          <li key={`slot-${index}`} aria-hidden className="size-10 rounded-full border-2 border-dashed border-white/15" />
        ))}
      </ol>
    </div>
  );
}
