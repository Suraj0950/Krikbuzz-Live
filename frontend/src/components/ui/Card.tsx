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

export function Card({ title, action, className, bodyClassName = 'px-5 pt-3 pb-5 sm:px-6 sm:pb-6', children }: CardProps) {
  return (
    <section aria-label={title} className={cn('min-w-0 overflow-hidden rounded-card glass', className)}>
      {title && (
        <header className="flex min-h-11 items-center justify-between gap-3 px-5 pt-4 sm:px-6">
          <h2 className="font-semibold sm:text-[1.0625rem]">{title}</h2>
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
