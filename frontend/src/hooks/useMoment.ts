import type { Ball } from '@krikbuzz/shared';
import { useEffect, useState } from 'react';
import { useMatchStore } from '@/store/matchStore';
import { ballTone } from '@/utils/ball';

const SHOW_MS = 2200;

const MOMENTS = {
  four: { word: 'FOUR', color: 'var(--color-pitch)' },
  six: { word: 'SIX', color: 'var(--color-lime)' },
  wicket: { word: 'WICKET', color: 'var(--color-danger)' },
} as const;

export interface Moment {
  kind: keyof typeof MOMENTS;
  word: string;
  color: string;
  seq: number;
  /** The batter who hit it, or the one who is out. */
  player: string;
}

export function momentOf(ball: Ball | null): Moment | null {
  if (!ball) return null;
  const kind = ballTone(ball);
  if (kind !== 'four' && kind !== 'six' && kind !== 'wicket') return null;
  return { kind, ...MOMENTS[kind], seq: ball.seq, player: kind === 'wicket' ? ball.dismissedPlayer! : ball.batsman };
}

/** The boundary or wicket that has just happened live, for as long as it should be celebrated. */
export function useMoment(): Moment | null {
  const liveBall = useMatchStore((store) => store.liveBall);
  const [hiddenSeq, setHiddenSeq] = useState(() => liveBall?.seq ?? 0);

  useEffect(() => {
    if (!liveBall) return;
    const timer = window.setTimeout(() => setHiddenSeq(liveBall.seq), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [liveBall]);

  const moment = momentOf(liveBall);
  return moment && moment.seq > hiddenSeq ? moment : null;
}
