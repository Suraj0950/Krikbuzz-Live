import { getTeam, formatOvers, type FixtureHistoryItem } from '@krikbuzz/shared';
import { ChevronRight, Medal } from 'lucide-react';
import { Link } from 'react-router';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { cn } from '@/utils/cn';

const tint = (teamId: string): string => `color-mix(in oklab, ${getTeam(teamId).color} 42%, var(--color-card))`;

export function FixtureCard({ item }: { item: FixtureHistoryItem }) {
  const [first, second] = item.innings;
  return (
    <Link to={`/results/${item.fixture}`} className="group block overflow-hidden rounded-card border border-line/70 bg-card shadow-card transition duration-200 hover:-translate-y-1 hover:border-muted/60">
      <div className="flex items-center justify-between px-5 py-4" style={first && second && { background: `linear-gradient(108deg, ${tint(first.battingTeam)} 49.8%, ${tint(second.battingTeam)} 50.2%)` }}>
        {item.innings.map((innings) => <TeamCrest key={innings.innings} teamId={innings.battingTeam} className="size-16 drop-shadow-lg transition-transform duration-200 group-hover:scale-105" />)}
      </div>
      <div className="p-4 sm:p-5">
        <ul className="space-y-1.5">
          {item.innings.map((innings) => (
            <li key={innings.innings} className={cn('flex items-baseline gap-3', item.result.winner !== innings.battingTeam && 'text-muted')}>
              <span className="min-w-0 flex-1 truncate font-semibold">{getTeam(innings.battingTeam).name}</span>
              <span className="score-type text-2xl leading-tight font-bold">{innings.runs}/{innings.wickets} <span className="text-base font-normal text-muted">({formatOvers(innings.legalBalls)})</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm font-semibold text-pitch">{item.result.summary}</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Medal className="size-4 shrink-0" aria-hidden /><span className="truncate"><span className="sr-only">Player of the match: </span>{item.result.playerOfTheMatch}</span></p>
        <p className="mt-3 flex items-center justify-between border-t border-line/60 pt-3 text-sm text-muted"><span>Match {item.fixture}</span><span className="flex items-center gap-0.5 transition-colors group-hover:text-ink">Scorecard<ChevronRight className="size-4" aria-hidden /></span></p>
      </div>
    </Link>
  );
}
