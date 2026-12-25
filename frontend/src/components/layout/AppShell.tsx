import { Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Avatar } from '@/components/ui/Avatar';
import { buttonStyles } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/states';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/utils/cn';
import { ConnectionStatus } from './ConnectionStatus';
import { Logo } from './Logo';
import { NAV_ITEMS, PROFILE_ITEM } from './navigation';

function Header() {
  const user = useAuthStore((auth) => auth.user);
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-night/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-4 hidden gap-1 md:flex">
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              cn('rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-raised text-ink' : 'text-muted hover:text-ink')}>
              {label}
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
              <Icon className="size-5" aria-hidden />
              {label}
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
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 pt-5 pb-28 outline-none sm:px-6 sm:pt-7 md:pb-14">
        <Suspense fallback={<LoadingBlock label="Loading page" rows={6} />}>
          <Outlet />
        </Suspense>
      </main>
      <MobileNav />
    </>
  );
}
