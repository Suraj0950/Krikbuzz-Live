import { formatOvers, getChase, getFixture, getTeam, isFirstInnings, projectedTotal, runRate, type MatchState } from '@krikbuzz/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudOff, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { LiveBadge } from '@/components/ui/Badge';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { useMatchStore } from '@/store/matchStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import { matchSituation } from '@/utils/situation';
import { MomentFlash, ScoreAnnouncer } from './MomentFlash';

/** A number that rolls upward when it changes. */
function RollingNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={value} initial={{ y: '70%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-70%', opacity: 0 }} transition={{ duration: 0.28 }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <div>
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="font-display text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
  </div>
);

export function LiveScoreHero({ state, children }: { state: MatchState; children?: ReactNode }) {
  const cachedAt = useMatchStore((store) => store.cachedAt);
  const innings = state.innings.at(-1);
  if (!innings) {
    return <section className="outfield rounded-card border border-line/70 p-8 text-center text-muted">The players are walking out. The first ball is moments away.</section>;
  }
  const fixture = getFixture(state.fixture);
  const batting = getTeam(innings.battingTeam);
  const bowling = getTeam(innings.bowlingTeam);
  const previous = state.innings.length === 2 ? state.innings[0]! : null;
  const chase = getChase(innings);
  const projected = projectedTotal(innings);

  return (
    <section aria-label={`Live score: ${batting.name} against ${bowling.name}`} className="outfield relative overflow-hidden rounded-card border border-line/70 shadow-card">
      <ScoreAnnouncer />
      {/* The graphic covers only this block, so the run chase below stays readable. */}
      <div className="relative overflow-hidden px-5 pt-5 pb-5 sm:px-7 sm:pt-7">
        <MomentFlash />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          {cachedAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-danger/15 px-2.5 py-1 text-xs font-semibold text-danger"><CloudOff className="size-3.5" aria-hidden />Saved {formatDateTime(cachedAt)}</span>
          ) : <LiveBadge />}
          <span>Match {state.fixture}, {isFirstInnings(innings.innings) ? '1st' : '2nd'} innings</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><MapPin className="size-3.5" aria-hidden />{fixture.venue}</span>
        </div>

        <div className="mt-6 flex items-center gap-4 sm:gap-6">
          <TeamCrest teamId={batting.id} className="size-16 sm:size-24" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold sm:text-xl">{batting.name}</p>
            <p className="flex flex-wrap items-baseline gap-x-4 font-display font-bold">
              <span className="flex items-baseline text-6xl leading-none sm:text-8xl" data-testid="score">
                <RollingNumber value={innings.runs} />
                <span className="text-muted">/</span>
                <RollingNumber value={innings.wickets} />
              </span>
              <span className="text-xl font-medium text-muted tabular-nums sm:text-2xl"><span data-testid="overs">{formatOvers(innings.legalBalls)}</span> overs</span>
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-3 text-sm">
          <TeamCrest teamId={bowling.id} className="size-8" />
          <span className="font-semibold">{bowling.name}</span>
          <span className="text-muted tabular-nums">{previous ? `${previous.runs}/${previous.wickets} (${formatOvers(previous.legalBalls)})` : 'yet to bat'}</span>
        </div>

      </div>
      <div className="px-5 pb-5 sm:px-7 sm:pb-7">
        <p className={cn('text-base font-semibold sm:text-lg', state.result || chase ? 'text-lime' : 'text-ink')}>{matchSituation(state)}</p>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line/60 pt-5 sm:grid-cols-4">
          <Stat label="Run rate" value={runRate(innings.runs, innings.legalBalls).toFixed(2)} />
          {chase
            ? <Stat label="Required rate" value={chase.requiredRunRate.toFixed(2)} />
            : <Stat label="Projected total" value={projected ?? '–'} />}
          {chase ? <Stat label="Target" value={chase.target} /> : <Stat label="Extras" value={innings.extras.total} />}
          <Stat label="Partnership" value={`${innings.partnership.runs} (${innings.partnership.balls})`} />
        </dl>
      </div>
      {children && <div className="border-t border-line/60 bg-night/35 p-5 sm:px-7">{children}</div>}
    </section>
  );
}
