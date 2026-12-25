import { getTeam } from '@krikbuzz/shared';
import { useId, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

const INK = '#080d18';
const line = { fill: 'none', stroke: INK, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** One emblem per team, drawn from its name. Colours come from the crest around it. */
const EMBLEMS: Record<string, (accent: string) => ReactNode> = {
  mum: (accent) => (
    <>
      <path d="M13 17c2 8 7 11 12 11h14c5 0 10-3 12-11 4 10-1 18-9 20l-3 9-7 6-7-6-3-9c-8-2-13-10-9-20Z" fill={INK} />
      <path d="m26 35 4 2m8-2-4 2" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  che: () => <path d="M32 32c0-3 4-3 4 1 0 5-8 6-9-1-1-8 9-12 15-5 6 9-2 20-13 18-13-2-16-18-7-26" {...line} strokeWidth="4.6" />,
  blr: (accent) => (
    <>
      <path d="M33 11c2 9 14 12 14 25 0 9-6 16-15 16s-15-7-15-15c0-7 4-10 6-16 3 2 5 5 5 8 4-4 6-11 5-18Z" fill={INK} />
      <path d="M32 33c4 4 6 6 6 10 0 3-3 6-6 6s-6-3-6-6c0-4 4-5 6-10Z" fill={accent} />
    </>
  ),
  del: () => <path d="M37 10 17 35h13l-4 18 21-27H34Z" fill={INK} />,
  kol: (accent) => (
    <>
      <path d="m33 30 16-16M36 38l14-12M25 27l11-14" {...line} strokeWidth="3.6" />
      <circle cx="25" cy="39" r="9.5" fill={INK} />
      <circle cx="22.5" cy="36.5" r="2.6" fill={accent} />
    </>
  ),
  hyd: () => <path d="M32 23 10 13c1 11 7 18 16 20l-5 2 8 3-5 12 8-5 8 5-5-12 8-3-5-2c9-2 15-9 16-20Z" fill={INK} />,
  jai: () => <path d="M20 12c3 13 1 25-7 36 12-8 16-23 7-36Zm12 0c3 13 1 26-7 38 12-9 16-25 7-38Zm12 0c3 13 1 25-7 36 12-8 16-23 7-36Z" fill={INK} />,
  pun: () => (
    <g fill={INK}>
      <path d="M32 30c6 0 12 7 12 13 0 5-4 6-7 5-3-1-7-1-10 0-3 1-7 0-7-5 0-6 6-13 12-13Z" />
      <ellipse cx="17" cy="29" rx="3.8" ry="5.2" transform="rotate(-24 17 29)" />
      <ellipse cx="26" cy="20" rx="4" ry="5.8" transform="rotate(-8 26 20)" />
      <ellipse cx="38" cy="20" rx="4" ry="5.8" transform="rotate(8 38 20)" />
      <ellipse cx="47" cy="29" rx="3.8" ry="5.2" transform="rotate(24 47 29)" />
    </g>
  ),
};

/** The team's shield. Decorative: its name is always written beside it. */
export function TeamCrest({ teamId, className = 'size-14' }: { teamId: string; className?: string }) {
  const { color, accent } = getTeam(teamId);
  const sheen = useId().replace(/\W/g, '');
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('shrink-0', className)}>
      <defs><linearGradient id={sheen} x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#080d18" stopOpacity="0.3" /></linearGradient></defs>
      <path d="M32 1 60 10v23c0 16-12 26-28 30C16 59 4 49 4 33V10Z" fill={accent} />
      <path d="M32 4.5 56.7 12.5V33c0 14-10.7 22.8-24.7 26.5C18 55.8 7.3 47 7.3 33V12.500Z" fill={color} />
      <path d="M32 4.5 56.7 12.5V33c0 14-10.7 22.8-24.7 26.5C18 55.8 7.3 47 7.3 33V12.5Z" fill={`url(#${sheen})`} />
      {EMBLEMS[teamId]?.(accent)}
    </svg>
  );
}
