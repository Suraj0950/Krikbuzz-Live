import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

const COLORS = ['#5B8DEF', '#00B87A', '#D97A3A', '#A97BEA', '#D9668F', '#3FA7B8'];
const colorFor = (name: string): string => COLORS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLORS.length]!;

export const Avatar = ({ name, className = 'size-9 text-xs' }: { name: string; className?: string }) => (
  <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full font-bold text-night', className)} style={{ background: colorFor(name) }}>
    {initials(name)}
  </span>
);
