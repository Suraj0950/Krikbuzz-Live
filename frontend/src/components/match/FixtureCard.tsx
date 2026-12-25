import { formatOvers, getTeam, type FixtureHistoryItem } from '@krikbuzz/shared';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { cn } from '@/utils/cn';

export function FixtureCard({ item }: { item: FixtureHistoryItem }) {
  return (
    <Link to={`/results/${item.fixture}`} className="group block rounded-card border border-line/70 bg-card p-4 shadow-card transition-colors hover:border-pitch/50 sm:p-5">
      <p className="flex justify-between text-sm text-muted"><span>Match {item.fixture}</span><ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></p>
      <ul className="mt-3 space-y-2.5">
        {item.innings.map((innings) => (
          <li key={innings.innings} className={cn('flex items-center gap-3', item.result.winner !== innings.battingTeam && 'text-muted')}>
            <TeamCrest teamId={innings.battingTeam} className="size-8" />
            <span className="min-w-0 flex-1 truncate font-semibold">{getTeam(innings.battingTeam).name}</span>
            <span className="font-display font-bold tabular-nums">{innings.runs}/{innings.wickets} <span className="text-sm font-normal text-muted">({formatOvers(innings.legalBalls)})</span></span>
          </li>
        ))}
      </ul>
      <p className="mt-3.5 text-sm font-semibold text-pitch">{item.result.summary}</p>
      <p className="mt-0.5 truncate text-sm text-muted">Player of the match: {item.result.playerOfTheMatch}</p>
    </Link>
  );
}
