import { memo, useId } from 'react';
import { cn } from '@/utils/cn';

const TOWERS = [
  { x: 56, y: 44, scale: 1.1 }, { x: 640, y: 66, scale: 0.66 },
  { x: 800, y: 66, scale: 0.66 }, { x: 1384, y: 44, scale: 1.1 },
];
const LAMPS = Array.from({ length: 12 }, (_, index) => ({ x: (index % 4) * 15 - 22.5, y: Math.floor(index / 4) * 13 - 13 }));
const STRIPES = Array.from({ length: 11 }, (_, index) => (index - 5.5) * 2);
/** Scattered by fixed strides, so every render draws the same crowd. */
const FLASHES = Array.from({ length: 22 }, (_, index) => ({ x: (index * 397 + 60) % 1440, y: 215 + ((index * 53) % 105), delay: (index * 0.83) % 5 }));

const STANDS = 'M0 70Q720 262 1440 70V432Q1080 332 720 330 360 332 0 432Z';

/**
 * The ground at night, seen from behind the bowler's arm, lit in the batting team's colour.
 * Purely decorative. `isCheering` lifts the lights after a boundary or a wicket.
 */
export const StadiumScene = memo(function StadiumScene({ color, isCheering = false, className }: { color: string; isCheering?: boolean; className?: string }) {
  const id = useId().replace(/\W/g, '');
  const ref = (name: string) => `url(#${id}${name})`;
  return (
    <div aria-hidden className={cn('pointer-events-none absolute left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden mask-b-from-60%', className)}>
      <svg viewBox="0 0 1440 640" preserveAspectRatio="xMidYMin slice" className="size-full">
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#060a13" /><stop offset="0.5" stopColor={`color-mix(in oklab, ${color} 34%, #080d18)`} />
          </linearGradient>
          <linearGradient id={`${id}stand`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={`color-mix(in oklab, ${color} 12%, #0c1322)`} /><stop offset="1" stopColor={`color-mix(in oklab, ${color} 26%, #0c1322)`} />
          </linearGradient>
          <radialGradient id={`${id}turf`} cx="0.5" cy="0.32" r="0.6">
            <stop offset="0" stopColor="#11694f" /><stop offset="0.55" stopColor="#0b4637" /><stop offset="1" stopColor="#08251f" />
          </radialGradient>
          <radialGradient id={`${id}glow`}><stop offset="0" stopColor="#eaf6ff" stopOpacity="0.75" /><stop offset="0.25" stopColor="#cfe6ff" stopOpacity="0.22" /><stop offset="1" stopColor="#cfe6ff" stopOpacity="0" /></radialGradient>
          <linearGradient id={`${id}beam`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbeeff" stopOpacity="0.2" /><stop offset="1" stopColor="#dbeeff" stopOpacity="0" /></linearGradient>
          <pattern id={`${id}crowd`} width="26" height="16" patternUnits="userSpaceOnUse">
            <g fill="#e8eefc">
              <circle cx="3" cy="4" r="1.7" opacity="0.34" /><circle cx="10" cy="3" r="1.7" opacity="0.14" /><circle cx="23" cy="5" r="1.7" opacity="0.22" />
              <circle cx="6" cy="12" r="1.7" opacity="0.18" /><circle cx="20" cy="12" r="1.7" opacity="0.3" />
            </g>
            <g fill={color}><circle cx="17" cy="4" r="1.8" opacity="0.85" /><circle cx="13" cy="12" r="1.8" opacity="0.6" /></g>
          </pattern>
          <clipPath id={`${id}field`}><ellipse cx="720" cy="660" rx="1010" ry="330" /></clipPath>
        </defs>

        <rect width="1440" height="640" fill={ref('sky')} />
        {TOWERS.map(({ x, y, scale }) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
            <path d="M-4 20h8l5 150H-9Z" fill="#1a2538" />
          </g>
        ))}

        <path d={STANDS} fill={ref('stand')} />
        <path d={STANDS} fill={ref('crowd')} className={cn('transition-opacity duration-300', isCheering ? 'opacity-100' : 'opacity-60')} />
        <path d="M0 70Q720 262 1440 70" fill="none" stroke="#24324a" strokeWidth="15" />
        <path d="M0 74Q720 266 1440 74" fill="none" stroke="#f1f7ff" strokeWidth="3" strokeDasharray="3 25" opacity="0.8" />
        <path d="M0 252Q720 262 1440 252" fill="none" stroke="#0a101d" strokeWidth="9" opacity="0.7" />
        {FLASHES.map(({ x, y, delay }) => <circle key={x} cx={x} cy={y} r="2.6" fill="#fff" opacity="0" className="animate-camera-flash" style={{ animationDelay: `${delay}s` }} />)}

        <g clipPath={ref('field')}>
          <rect y="320" width="1440" height="320" fill={ref('turf')} />
          {STRIPES.map((step) => <path key={step} d={`M${720 + step * 52} 320h52L${720 + (step + 1) * 190} 640h-190Z`} fill="#fff" opacity="0.028" />)}
          <ellipse cx="720" cy="660" rx="965" ry="306" fill="none" stroke="#f8fafc" strokeWidth="3" opacity="0.5" />
          <ellipse cx="720" cy="500" rx="400" ry="96" fill="none" stroke="#f8fafc" strokeWidth="2" strokeDasharray="10 12" opacity="0.28" />
          <path d="M690 432h60l34 150H656Z" fill="#c9b27c" opacity="0.42" />
          <path d="M684 446h72M668 548h104" stroke="#f8fafc" strokeWidth="2.5" opacity="0.6" />
          <path d="M714 438v-22m6 22v-22m6 22v-22" stroke="#f8fafc" strokeWidth="2.2" opacity="0.8" />
        </g>
        {/* Advertising boards around the rope. */}
        <ellipse cx="720" cy="660" rx="1012" ry="333" fill="none" stroke="#0a101d" strokeWidth="17" />
        <ellipse cx="720" cy="660" rx="1012" ry="333" fill="none" stroke={color} strokeWidth="10" strokeDasharray="120 9" opacity={isCheering ? 1 : 0.8} />

        <g className={cn('transition-opacity duration-300', isCheering ? 'opacity-100' : 'opacity-80')}>
          {TOWERS.map(({ x, y, scale }) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
              <path d={x < 720 ? 'M-30 10 30-6 560 520 150 560Z' : 'M30 10-30-6-560 520-150 560Z'} fill={ref('beam')} />
              <rect x="-33" y="-23" width="66" height="46" rx="4" fill="#1a2538" />
              {LAMPS.map((lamp) => <circle key={`${lamp.x}-${lamp.y}`} cx={lamp.x} cy={lamp.y} r="4.8" fill="#f4faff" />)}
              <circle r="150" fill={ref('glow')} />
            </g>
          ))}
        </g>
      </svg>
      {/* Quietens the picture where the score is written. */}
      <div className="absolute inset-0 bg-night/45 lg:bg-transparent lg:bg-linear-to-r lg:from-night/70 lg:via-night/30 lg:via-45% lg:to-transparent lg:to-75%" />
    </div>
  );
});
