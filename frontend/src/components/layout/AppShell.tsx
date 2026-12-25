import { motion } from 'framer-motion';
import { Suspense, useEffect, useState, type CSSProperties } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { getTeam } from '@krikbuzz/shared';
import { Avatar } from '@/components/ui/Avatar';
import { buttonStyles } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/states';
import { useMatchStore } from '@/store/matchStore';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/utils/cn';
import { Ambient } from './Ambient';
import { ConnectionStatus } from './ConnectionStatus';
import { Footer } from './Footer';
import { Logo } from './Logo';
import { NAV_ITEMS, PROFILE_ITEM } from './navigation';

/** Clear over the top of a page, frosted once content slides beneath it. */
function useIsScrolled(): boolean {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > 16);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return isScrolled;
}

/** The two sides' colours, which light the whole page. */
function useTeamColors(): CSSProperties | undefined {
  const batting = useMatchStore((store) => store.state?.innings.at(-1)?.battingTeam);
  const bowling = useMatchStore((store) => store.state?.innings.at(-1)?.bowlingTeam);
  return batting && bowling ? ({ '--team': getTeam(batting).color, '--rival': getTeam(bowling).color } as CSSProperties) : undefined;
}

function Header() {
  const isScrolled = useIsScrolled();
  const user = useAuthStore((auth) => auth.user);
  return (
    <header className={cn('sticky top-0 z-40 border-b transition-colors duration-300', isScrolled ? 'border-white/8 bg-night/92 lg:bg-night/70 lg:backdrop-blur-xl' : 'border-transparent')}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-4 hidden gap-1 md:flex">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              cn('relative isolate flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors', isActive ? 'text-ink' : 'text-ink/70 hover:text-ink')}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" aria-hidden className="absolute inset-0 -z-10 rounded-full bg-white/12" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <Icon className={cn('hidden size-4 lg:block', isActive && 'text-pitch')} aria-hidden />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <ConnectionStatus />
          {user ? (
            <Link to="/profile" aria-label={`${user.name}, your profile`} className="hidden rounded-full md:block"><Avatar name={user.name} /></Link>
          ) : (
            <Link to="/login" className={buttonStyles('primary', 'sm', 'hidden md:inline-flex')}>Log in</Link>
          )}
        </div>
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-[1.75rem] border border-white/12 bg-night shadow-2xl shadow-black/60 md:hidden">
      <ul className="grid grid-cols-5">
        {[...NAV_ITEMS, PROFILE_ITEM].map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} end={to === '/'} className={({ isActive }) =>
              cn('flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium', isActive ? 'text-pitch' : 'text-muted')}>
              {({ isActive }) => (
                <>
                  <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', isActive && 'bg-pitch/18')}><Icon className="size-5" aria-hidden /></span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const teamColors = useTeamColors();
  const isMatchTab = pathname.startsWith('/match/');
  useEffect(() => {
    if (!isMatchTab) window.scrollTo(0, 0);
  }, [pathname, isMatchTab]);

  return (
    <div style={teamColors} className="transition-[--team,--rival] duration-1000">
      <Ambient />
      <a href="#main" className="sr-only z-50 rounded-lg bg-pitch px-4 py-2 font-semibold text-night focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 min-h-[calc(100dvh-4rem)] pt-5 pb-12 outline-none sm:px-6 sm:pt-7">
        <Suspense fallback={<LoadingBlock label="Loading page" rows={6} />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
