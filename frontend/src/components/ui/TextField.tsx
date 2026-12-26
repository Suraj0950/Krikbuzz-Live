import type { LucideIcon } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  icon?: LucideIcon;
  trailing?: ReactNode;
}

export function TextField({ label, error, hint, icon: Icon, trailing, className, ...input }: TextFieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="group relative">
        {Icon && <Icon aria-hidden className={cn('pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 transition-colors', error ? 'text-danger' : 'text-muted group-focus-within:text-pitch')} />}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cn(
            'h-12 w-full rounded-2xl border bg-night/50 px-4 text-base transition-colors placeholder:text-muted/70',
            error ? 'border-danger' : 'border-white/14 hover:border-white/30',
            Icon && 'pl-12',
            trailing ? 'pr-12' : '',
            className,
          )}
          {...input}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {note && <p id={`${id}-note`} className={cn('mt-1.5 text-sm', error ? 'text-danger' : 'text-muted')}>{note}</p>}
    </div>
  );
}
