import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

const TONES = {
  neutral: 'bg-raised text-muted',
  pitch: 'bg-pitch/15 text-pitch',
  lime: 'bg-lime/15 text-lime',
  danger: 'bg-danger/15 text-danger',
};

export const Badge = ({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone])}>{children}</span>
);

export const LiveBadge = () => (
  <span className="inline-flex items-center gap-2 rounded-md bg-lime px-2.5 py-1 text-xs font-extrabold text-night">
    <span className="size-1.5 animate-pulse rounded-full bg-night" aria-hidden />
    LIVE
  </span>
);
