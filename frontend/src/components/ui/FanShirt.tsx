import { useId } from 'react';
import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

const INK = 'var(--color-night)';

interface FanShirtProps {
  name: string;
  /** Printed as the shirt number. Fans without a rank get their initials. */
  rank?: number;
  className?: string;
}

/** The back of a fan's own shirt. Decorative: the name and rank are always written beside it. */
export function FanShirt({ name, rank, className = 'size-40' }: FanShirtProps) {
  const sheen = useId().replace(/\W/g, '');
  const surname = [...(name.trim().split(/\s+/).at(-1) || 'Your name').toUpperCase()].slice(0, 14).join('');
  const number = rank === undefined ? initials(name) || 'XI' : String(rank);
  return (
    <svg viewBox="0 0 200 196" aria-hidden className={cn('shrink-0 drop-shadow-[0_18px_24px_rgb(0_0_0/0.55)]', className)}>
      <defs><linearGradient id={sheen} x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.45" /><stop offset="0.4" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#080d18" stopOpacity="0.35" /></linearGradient></defs>
      <path d="M70 12 28 28 4 82l34 17v87q62 10 124 0V99l34-17-24-54-42-16c-10 12-50 12-60 0Z" fill="var(--color-pitch)" />
      <path d="M4 82l34 17 4-10L8.5 72Zm192 0-34 17-4-10 33.5-17ZM38 172q62 10 124 0v14q-62 10-124 0ZM70 12c10 12 50 12 60 0l9 3.5c-12 19-66 19-78 0Z" fill="var(--color-lime)" />
      <path d="M70 12 28 28 4 82l34 17v87q62 10 124 0V99l34-17-24-54-42-16c-10 12-50 12-60 0Z" fill={`url(#${sheen})`} />
      <g className="score-type" textAnchor="middle" fontWeight="800" fill={INK}>
        <text x="100" y="66" fontSize="22" {...(surname.length > 8 && { textLength: 106, lengthAdjust: 'spacingAndGlyphs' as const })}>{surname}</text>
        <text x="100" y="148" fontSize={number.length > 3 ? 48 : 88}>{number}</text>
      </g>
    </svg>
  );
}
