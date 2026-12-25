import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface CardProps {
  title?: string;
  /** Right-aligned slot in the header. */
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function Card({ title, action, className, bodyClassName = 'p-4 sm:p-5', children }: CardProps) {
  return (
    <section aria-label={title} className={cn('min-w-0 overflow-hidden rounded-card border border-line/70 bg-card shadow-card', className)}>
      {title && (
        <header className="flex min-h-13 items-center justify-between gap-3 border-b border-line/60 px-4 py-2 sm:px-5">
          <h2 className="text-base font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
