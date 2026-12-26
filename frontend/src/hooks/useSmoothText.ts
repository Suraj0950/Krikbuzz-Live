import { useEffect, useState } from 'react';

const prefersReducedMotion = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Reveals text at an even pace although it arrives in bursts: quicker the further behind it is.
 * Text that is already complete when first shown appears at once.
 */
export function useSmoothText(text: string, isComplete: boolean): string {
  const [isInstant] = useState(() => isComplete || prefersReducedMotion());
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (isInstant || shown >= text.length) return;
    const frame = requestAnimationFrame(() => setShown(shown + Math.ceil((text.length - shown) / 30)));
    return () => cancelAnimationFrame(frame);
  }, [isInstant, shown, text]);
  return isInstant ? text : text.slice(0, shown);
}
