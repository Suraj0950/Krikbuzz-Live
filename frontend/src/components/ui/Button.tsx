import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

const VARIANTS = {
  primary: 'bg-pitch text-night hover:bg-pitch/85',
  secondary: 'bg-raised text-ink ring-1 ring-inset ring-line hover:bg-line',
  ghost: 'text-muted hover:bg-raised hover:text-ink',
};
const SIZES = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-sm', icon: 'size-11' };

export const buttonStyles = (variant: keyof typeof VARIANTS = 'primary', size: keyof typeof SIZES = 'md', extra?: string): string =>
  cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition active:scale-[0.97]',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    extra,
  );

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  isLoading?: boolean;
  children: ReactNode;
}

export function Button({ variant, size, isLoading = false, disabled, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || isLoading} aria-busy={isLoading} className={buttonStyles(variant, size, className)} {...rest}>
      {isLoading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
