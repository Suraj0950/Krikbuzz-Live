import { formatOvers, getTeam, type MatchState } from '@krikbuzz/shared';
import type { CSSProperties } from 'react';
import { LiveBadge } from '@/components/ui/Badge';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { useMoment } from '@/hooks/useMoment';
import { useMatchStore } from '@/store/matchStore';
import { matchSituation } from '@/utils/situation';
import { BallChip } from './BallChip';
import { MomentFlash, ScoreAnnouncer } from './MomentFlash';

/** One-line score for places whose own content should come first. */
export function CompactScore({ state }: { state: MatchState }) {
  const isCached = useMatchStore((store) => store.cachedAt !== null);
  const moment = useMoment();
  const innings = state.innings.at(-1);
  if (!innings) return null;
  const team = getTeam(innings.battingTeam);
  return (
    <section aria-label="Live score" className="outfield relative overflow-hidden rounded-card border border-line/70 px-4 py-3.5 shadow-card sm:px-5" style={{ '--team': team.color } as CSSProperties}>
      <MomentFlash moment={moment} isCompact />
      <ScoreAnnouncer />
      <div className="flex items-center gap-3 sm:gap-4">
        <TeamCrest teamId={team.id} className="size-14" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2.5">
            <span className="font-display font-semibold"><span className="sm:hidden">{team.short}</span><span className="hidden sm:inline">{team.name}</span></span>
            <span className="score-type text-4xl leading-none font-extrabold" data-testid="score">{innings.runs}/{innings.wickets}</span>
            <span className="score-type text-lg font-medium text-ink/80">{formatOvers(innings.legalBalls)} overs</span>
          </p>
          <p className="mt-1 truncate text-sm text-lime">{matchSituation(state)}</p>
        </div>
        <ol aria-label="Last six balls" className="hidden gap-1.5 lg:flex">
          {state.recentBalls.slice(-6).map((ball) => <li key={ball.seq}><BallChip ball={ball} className="size-8" /></li>)}
        </ol>
        {!isCached && <span className="hidden sm:block"><LiveBadge /></span>}
      </div>
    </section>
  );
}
