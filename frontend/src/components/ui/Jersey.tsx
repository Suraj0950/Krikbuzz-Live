import { getTeam } from '@krikbuzz/shared';
import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

/** A player's shirt in team colours, with their initials where the number would be. */
export function Jersey({ teamId, name, className = 'size-14' }: { teamId: string; name: string; className?: string }) {
  const { color, accent } = getTeam(teamId);
  return (
    <svg viewBox="0 0 64 60" aria-hidden className={cn('shrink-0', className)}>
      <path d="M22 4 9 9 1 25l11 6v27h40V31l11-6L55 9 42 4c-3 6-17 6-20 0Z" fill={color} />
      <path d="M12 31v27h5V20Zm40 0v27h-5V20ZM22 4c3 6 17 6 20 0l4 1.5c-4 9-24 9-28 0Z" fill={accent} />
      <text x="32" y="43" textAnchor="middle" className="score-type" fontWeight="800" fontSize="21" fill="#080d18">{initials(name)}</text>
    </svg>
  );
}
