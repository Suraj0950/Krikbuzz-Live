import { getTeam } from '@krikbuzz/shared';
import { cn } from '@/utils/cn';

/** Generated crest: the team's colour, its initials and a cricket-ball seam. */
export function TeamCrest({ teamId, className = 'size-14' }: { teamId: string; className?: string }) {
  const team = getTeam(teamId);
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('shrink-0', className)}>
      <path d="M32 2 58 11v22c0 15-11 25-26 29C17 58 6 48 6 33V11Z" fill={team.color} />
      <path d="M32 2 58 11v22c0 15-11 25-26 29Z" fill="#080d18" opacity="0.18" />
      <path d="M12 44c12-7 28-7 40 0" fill="none" stroke={team.accent} strokeWidth="2" strokeDasharray="3 3" />
      <text x="32" y="35" textAnchor="middle" fontFamily="Space Grotesk Variable, sans-serif" fontWeight="700" fontSize="17" fill="#080d18">{team.short}</text>
    </svg>
  );
}
