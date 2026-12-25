import { LogoMark } from './Logo';

export const Footer = () => (
  <footer className="border-t border-white/8 pb-24 md:pb-0">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-7 text-sm text-muted sm:px-6">
      <LogoMark className="size-8" />
      <p className="font-display font-semibold text-ink">Every ball. Every moment. Every fan.</p>
      <p className="sm:ml-auto">A simulated league. Teams and players are fictional.</p>
    </div>
  </footer>
);
