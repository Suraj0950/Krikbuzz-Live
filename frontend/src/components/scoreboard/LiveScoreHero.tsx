import { formatOvers, getChase, getFixture, getTeam, isFirstInnings, projectedTotal, runRate, type InningsState, type MatchState } from '@krikbuzz/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudOff, MapPin } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { LiveBadge } from '@/components/ui/Badge';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { useMoment } from '@/hooks/useMoment';
import { useMatchStore } from '@/store/matchStore';
import { cn } from '@/utils/cn';
import { formatDateTime, plural } from '@/utils/format';
import { matchSituation } from '@/utils/situation';
import { MomentFlash, ScoreAnnouncer } from './MomentFlash';
import { StadiumScene } from './StadiumScene';

/** A number that rolls upward when it changes. */
function RollingNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden">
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
    <dd className="score-type text-3xl leading-tight font-bold">{value}</dd>
  </div>
);

/** Score after the first `overs` completed overs. */
const scoreAfter = ({ overs }: InningsState, count: number): string => {
  const played = overs.slice(0, count);
  return `${played.reduce((sum, over) => sum + over.runs, 0)}/${played.reduce((sum, over) => sum + over.wickets, 0)}`;
};

/** How far the chase has come, and how the other side stood at the same point. */
function ChaseProgress({ first, second }: { first: InningsState; second: InningsState }) {
  const target = first.runs + 1;
  const done = Math.floor(second.legalBalls / 6);
  const canCompare = done > 0 && first.overs.length >= done;
  return (
    <div className="mt-4 max-w-xl">
      <div className="h-2.5 overflow-hidden rounded-full bg-night/70" role="progressbar" aria-label="Runs scored towards the target" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(second.runs, target)}>
        <motion.div className="h-full rounded-full bg-lime" initial={false} animate={{ width: `${Math.min(100, (second.runs / target) * 100)}%` }} transition={{ duration: 0.4 }} />
      </div>
      {canCompare && (
        <p className="mt-2 text-sm text-ink/80 tabular-nums">
          After {plural(done, 'over')}: {getTeam(second.battingTeam).short} {scoreAfter(second, done)}, {getTeam(first.battingTeam).short} were {scoreAfter(first, done)}
        </p>
      )}
    </div>
  );
}

export function LiveScoreHero({ state, children }: { state: MatchState; children?: ReactNode }) {
  const cachedAt = useMatchStore((store) => store.cachedAt);
  const moment = useMoment();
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
    <section aria-label={`Live score: ${batting.name} against ${bowling.name}`} className="relative isolate" style={{ '--team': batting.color } as CSSProperties}>
      <StadiumScene color={batting.color} isCheering={moment !== null} className="-top-28 h-[calc(100%+7rem)] lg:-top-12 lg:h-[calc(100%+3rem)]" />
      <ScoreAnnouncer />
      <div className="relative py-2 sm:py-4">
        {/* The graphic covers only this block, so the run chase below stays readable. */}
        <div className="absolute inset-y-0 left-1/2 z-10 w-screen -translate-x-1/2"><MomentFlash moment={moment} /></div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-ink/85">
          {cachedAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-danger px-2.5 py-1 text-xs font-semibold text-night"><CloudOff className="size-3.5" aria-hidden />Saved {formatDateTime(cachedAt)}</span>
          ) : <LiveBadge />}
          <span>Match {state.fixture}, {isFirstInnings(innings.innings) ? '1st' : '2nd'} innings</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><MapPin className="size-3.5" aria-hidden />{fixture.venue}</span>
        </div>

        <div className="mt-8 flex flex-col gap-7 sm:mt-16 lg:mt-20 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-end gap-4 sm:gap-6">
            <TeamCrest teamId={batting.id} className="size-24 drop-shadow-2xl sm:size-40" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-semibold sm:text-2xl">{batting.name}</p>
              <p className="flex flex-wrap items-baseline gap-x-4 score-type">
                <span className="flex items-baseline text-7xl leading-[0.9] font-extrabold sm:text-[8.5rem]" data-testid="score">
                  <RollingNumber value={innings.runs} />
                  <span className="mx-0.5 font-medium text-ink/50">/</span>
                  <RollingNumber value={innings.wickets} />
                </span>
                <span className="text-2xl font-semibold text-ink/85 sm:text-3xl"><span data-testid="overs">{formatOvers(innings.legalBalls)}</span> overs</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 lg:flex-row-reverse lg:items-end lg:text-right">
            <TeamCrest teamId={bowling.id} className="size-11 drop-shadow-xl lg:size-24" />
            <div>
              <p className="font-display font-semibold lg:text-xl">{bowling.name}</p>
              <p className="score-type text-ink/85">
                {previous ? <><span className="text-2xl font-bold text-ink lg:text-5xl">{previous.runs}/{previous.wickets}</span> <span className="text-base lg:text-xl">({formatOvers(previous.legalBalls)})</span></> : <span className="text-lg lg:text-2xl">Yet to bat</span>}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 sm:mt-7">
        <p className={cn('font-display text-xl font-semibold sm:text-2xl', (state.result || chase) && 'text-lime')}>{matchSituation(state)}</p>
        {previous && <ChaseProgress first={previous} second={innings} />}
      </div>

      <div className="mt-6 rounded-card border border-white/10 bg-stand/80 shadow-card backdrop-blur-xl">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 px-5 py-5 sm:grid-cols-4 sm:px-7">
          <Stat label="Run rate" value={runRate(innings.runs, innings.legalBalls).toFixed(2)} />
          {chase
            ? <Stat label="Required rate" value={chase.requiredRunRate.toFixed(2)} />
            : <Stat label="Projected total" value={projected ?? '–'} />}
          {chase ? <Stat label="Target" value={chase.target} /> : <Stat label="Extras" value={innings.extras.total} />}
          <Stat label="Partnership" value={`${innings.partnership.runs} (${innings.partnership.balls})`} />
        </dl>
        {children && <div className="border-t border-white/10 px-5 py-5 sm:px-7">{children}</div>}
      </div>
    </section>
  );
}
