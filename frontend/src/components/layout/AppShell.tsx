import { motion } from 'framer-motion';
import { Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Avatar } from '@/components/ui/Avatar';
import { buttonStyles } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/states';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/utils/cn';
import { ConnectionStatus } from './ConnectionStatus';
import { Footer } from './Footer';
import { Logo } from './Logo';
import { NAV_ITEMS, PROFILE_ITEM } from './navigation';

function Header() {
  const user = useAuthStore((auth) => auth.user);
  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-night/75 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-4 hidden gap-1 md:flex">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              cn('relative isolate flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors', isActive ? 'text-ink' : 'text-ink/70 hover:text-ink')}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" aria-hidden className="absolute inset-0 -z-10 rounded-full bg-white/12" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <Icon className={cn('size-4', isActive && 'text-pitch')} aria-hidden />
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
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-stand/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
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
  const isMatchTab = pathname.startsWith('/match/');
  useEffect(() => {
    if (!isMatchTab) window.scrollTo(0, 0);
  }, [pathname, isMatchTab]);

  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-lg bg-pitch px-4 py-2 font-semibold text-night focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 min-h-[calc(100dvh-4rem)] pt-5 pb-12 outline-none sm:px-6 sm:pt-7">
        <Suspense fallback={<LoadingBlock label="Loading page" rows={6} />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileNav />
    </>
  );
}
