import { getFixture, type PublicUser } from '@krikbuzz/shared';
import { LogOut, Target } from 'lucide-react';
import { Link } from 'react-router';
import { StadiumScene } from '@/components/scoreboard/StadiumScene';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonStyles } from '@/components/ui/Button';
import { FanShirt } from '@/components/ui/FanShirt';
import { matchPath } from '@/constants/config';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useLeaderboard, useMyPredictions } from '@/hooks/useFanData';
import { useMatchStore } from '@/store/matchStore';

/** The fan's account as a match ticket: who they are on top, how they are doing on the stub. */
export function FanPass({ user, onLogOut }: { user: PublicUser; onLogOut: () => void }) {
  const { matchId } = useLiveMatch();
  const rank = useLeaderboard(matchId).data?.me?.rank;
  const stats = useMyPredictions(matchId).data?.stats;
  const teamId = useMatchStore((store) => store.state?.innings.at(-1)?.battingTeam) ?? getFixture(1).first.id;
  const totals = [
    ['Rank', rank === undefined ? '–' : `#${rank}`],
    ['Points', stats?.points ?? '–'],
    ['Exact', stats?.correct ?? '–'],
    ['Accuracy', stats ? `${stats.accuracy}%` : '–'],
  ] as const;
  return (
    <section aria-label="Account" className="relative isolate animate-rise overflow-hidden rounded-card glass ticket [--stub:6.5rem]">
      <StadiumScene teamId={teamId} className="-top-36" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-night/90 via-night/65 to-night/25" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-(--stub) bg-night/60" />
      <div className="flex flex-col items-center gap-5 px-5 py-7 text-center sm:flex-row sm:gap-8 sm:px-8 sm:text-left">
        <FanShirt name={user.name} rank={rank} className="size-36 sm:size-48" />
        <div className="w-full min-w-0 flex-1">
          <Badge tone={user.role === 'admin' ? 'lime' : 'pitch'}>{user.role === 'admin' ? 'Admin' : 'Fan'}</Badge>
          <p className="mt-2 font-display text-3xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-5xl">{user.name}</p>
          <p className="mt-1.5 truncate text-ink/75">{user.email}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
            <Link to={matchPath('predictions')} className={buttonStyles()}><Target className="size-4" aria-hidden />Predict an over</Link>
            <Button variant="secondary" onClick={onLogOut}><LogOut className="size-4" aria-hidden />Log out</Button>
          </div>
        </div>
      </div>
      <dl className="mx-5 grid h-(--stub) grid-cols-4 items-center border-t-2 border-dashed border-white/20 text-center sm:mx-8">
        {totals.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-ink/70 sm:text-sm">{label}</dt>
            <dd className="score-type text-3xl leading-tight font-extrabold max-[360px]:text-2xl sm:text-4xl">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
