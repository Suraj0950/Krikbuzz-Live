import { Link } from 'react-router';

export const LogoMark = ({ className = 'size-9' }: { className?: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden>
    <g transform="rotate(-32 20 20)">
      <circle cx="20" cy="20" r="17" fill="#00d68f" />
      <path d="M17 3.4c2.4 10 2.4 23.200 0 33.200M23 3.400c-2.400 10-2.400 23.200 0 33.200" fill="none" stroke="#080d18" strokeWidth="1.6" />
      <path d="M14.500 9.500h2.800M15 15h3M15.200 20h3M15 25h3M14.500 30.500h2.800M22.700 9.500h2.800M22 15h3M21.800 20h3M22 25h3M22.700 30.500h2.800" stroke="#080d18" strokeWidth="1.300" strokeLinecap="round" />
    </g>
  </svg>
);

export const Logo = () => (
  <Link to="/" aria-label="Krikbuzz Live, home" className="flex items-center gap-2.5 rounded-lg">
    <LogoMark />
    <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap">Krikbuzz <span className="text-lime">Live</span></span>
  </Link>
);
