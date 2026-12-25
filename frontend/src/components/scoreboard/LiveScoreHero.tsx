import { formatOvers, getChase, getFixture, getTeam, isFirstInnings, projectedTotal, runRate, type InningsState, type MatchState, type Team } from '@krikbuzz/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudOff, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { LiveBadge } from '@/components/ui/Badge';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { useMoment } from '@/hooks/useMoment';
import { useMatchStore } from '@/store/matchStore';
import { cn } from '@/utils/cn';
import { formatDateTime, plural } from '@/utils/format';
import { matchSituation } from '@/utils/situation';
import { MomentRibbon, ScoreAnnouncer } from './MomentFlash';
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
    <dd className="score-type text-3xl leading-tight font-bold sm:text-4xl">{value}</dd>
  </div>
);

function Side({ team, isBatting = false, className, children }: { team: Team; isBatting?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col items-center text-center', className)}>
      <span className="relative">
        <span aria-hidden className={cn('absolute -inset-1/3 -z-10 rounded-full blur-2xl', isBatting ? 'opacity-60' : 'opacity-25')} style={{ background: `radial-gradient(closest-side, ${team.color}, transparent)` }} />
        <TeamCrest teamId={team.id} className={cn('drop-shadow-[0_18px_30px_rgb(0_0_0/0.55)]', isBatting ? 'size-24 sm:size-32 lg:size-44' : 'size-24 sm:size-28 lg:size-36')} />
      </span>
      <p className="mt-3 font-display font-semibold [text-shadow:0_1px_12px_rgb(0_0_0/0.9)] lg:mt-4 lg:text-2xl">{team.name}</p>
      <p className="score-type text-lg font-medium text-ink/90 [text-shadow:0_1px_10px_rgb(0_0_0/0.9)] lg:text-2xl">{children}</p>
    </div>
  );
}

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
    <div className="mx-auto mt-4 max-w-xl text-center">
      <div className="h-2 overflow-hidden rounded-full bg-white/12" role="progressbar" aria-label="Runs scored towards the target" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(second.runs, target)}>
        <motion.div className="h-full rounded-full bg-linear-to-r from-pitch to-lime" initial={false} animate={{ width: `${Math.min(100, (second.runs / target) * 100)}%` }} transition={{ duration: 0.4 }} />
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
    return <section className="glass rounded-card p-8 text-center text-muted">The players are walking out. The first ball is moments away.</section>;
  }
  const fixture = getFixture(state.fixture);
  const batting = getTeam(innings.battingTeam);
  const bowling = getTeam(innings.bowlingTeam);
  const previous = state.innings.length === 2 ? state.innings[0]! : null;
  const chase = getChase(innings);
  const projected = projectedTotal(innings);

  return (
    <section aria-label={`Live score: ${batting.name} against ${bowling.name}`} className="relative isolate">
      <StadiumScene teamId={batting.id} flash={moment?.color} className="-top-21 sm:-top-23" />
      <ScoreAnnouncer />
      <div className="relative pt-3 pb-28 sm:pt-6 lg:pb-32">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm font-medium text-ink/85">
          {cachedAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-xs font-semibold text-night"><CloudOff className="size-3.5" aria-hidden />Saved {formatDateTime(cachedAt)}</span>
          ) : <LiveBadge />}
          <span>Match {state.fixture}, {isFirstInnings(innings.innings) ? '1st' : '2nd'} innings</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><MapPin className="size-3.5" aria-hidden />{fixture.venue}</span>
        </div>

        {/* On a phone the crests share a row above the score; from tablets up they stand either side of it. */}
        <div className="mt-7 grid grid-cols-2 items-center gap-y-5 sm:mt-12 md:grid-cols-[1fr_auto_1fr]">
          <Side team={batting} isBatting>Batting</Side>
          <Side team={bowling} className="md:order-last">
            {previous ? <><span className="text-xl font-bold text-ink lg:text-3xl">{previous.runs}/{previous.wickets}</span> ({formatOvers(previous.legalBalls)})</> : 'Yet to bat'}
          </Side>
          <p className="col-span-2 text-center score-type md:col-span-1">
            <motion.span key={moment?.seq ?? 0} initial={moment ? { scale: 1.12 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}
              className="flex items-baseline justify-center text-[clamp(6rem,14vw,12rem)] leading-[0.82] font-extrabold drop-shadow-[0_10px_40px_rgb(0_0_0/0.6)]" data-testid="score">
              <RollingNumber value={innings.runs} />
              <span className="mx-1 font-light text-ink/45">/</span>
              <RollingNumber value={innings.wickets} />
            </motion.span>
            <span className="mt-4 block text-2xl font-semibold text-ink/85 lg:mt-6 lg:text-3xl"><span data-testid="overs">{formatOvers(innings.legalBalls)}</span> overs</span>
          </p>
        </div>
        <MomentRibbon moment={moment} />
      </div>

      <div className="rounded-card glass max-lg:bg-stand/88 lg:backdrop-blur-xl">
        <div className="px-5 pt-6 sm:px-8 sm:pt-7">
          <p className={cn('text-center font-display text-xl font-semibold text-balance sm:text-2xl', (state.result || chase) && 'text-lime')}>{matchSituation(state)}</p>
          {previous && <ChaseProgress first={previous} second={innings} />}
        </div>
        <dl className="grid grid-cols-2 gap-y-5 px-3 py-6 text-center sm:grid-cols-4 sm:divide-x sm:divide-white/8">
          <Stat label="Run rate" value={runRate(innings.runs, innings.legalBalls).toFixed(2)} />
          {chase
            ? <Stat label="Required rate" value={chase.requiredRunRate.toFixed(2)} />
            : <Stat label="Projected total" value={projected ?? '–'} />}
          {chase ? <Stat label="Target" value={chase.target} /> : <Stat label="Extras" value={innings.extras.total} />}
          <Stat label="Partnership" value={`${innings.partnership.runs} (${innings.partnership.balls})`} />
        </dl>
        {children && <div className="mx-5 border-t border-white/8 py-6 sm:mx-8">{children}</div>}
      </div>
    </section>
  );
}
