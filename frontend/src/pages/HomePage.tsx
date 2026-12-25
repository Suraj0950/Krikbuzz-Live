import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { AskPrompt } from '@/components/assistant/AskPrompt';
import { CommentaryFeed } from '@/components/commentary/CommentaryFeed';
import { Leaderboard } from '@/components/leaderboard/Leaderboard';
import { useDocumentTitle } from '@/components/layout/PageTitle';
import { AdminControls } from '@/components/match/AdminControls';
import { FixtureCard } from '@/components/match/FixtureCard';
import { PredictionCard } from '@/components/predictions/PredictionCard';
import { LastSixBalls } from '@/components/scoreboard/BallStrips';
import { CreaseCard } from '@/components/scoreboard/CreaseCard';
import { InningsTrack } from '@/components/scoreboard/InningsTrack';
import { LiveScoreHero } from '@/components/scoreboard/LiveScoreHero';
import { buttonStyles } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { matchPath } from '@/constants/config';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useHistory } from '@/hooks/useFanData';
import { useMatchStore } from '@/store/matchStore';
import { MatchGate } from '@/components/match/MatchGate';

const SeeAll = ({ to, label }: { to: string; label: string }) => (
  <Link to={to} className="flex items-center gap-1 text-sm font-semibold text-pitch hover:text-lime">{label}<ArrowRight className="size-4" aria-hidden /></Link>
);

function RecentResults() {
  const { matchId } = useLiveMatch();
  const fixtures = useHistory(matchId).data?.pages[0]?.fixtures.slice(0, 3) ?? [];
  if (fixtures.length === 0) return null;
  return (
    <section aria-labelledby="recent-results">
      <div className="mb-4 flex items-center justify-between"><h2 id="recent-results" className="text-xl font-semibold">Recent results</h2><SeeAll to="/results" label="All results" /></div>
      <div className="grid gap-4 md:grid-cols-3">{fixtures.map((item) => <FixtureCard key={item.fixture} item={item} />)}</div>
    </section>
  );
}

export default function HomePage() {
  useDocumentTitle('Krikbuzz Live');
  const state = useMatchStore((store) => store.state);
  const innings = state?.innings.at(-1);
  return (
    <div className="space-y-6">
      <h1 className="sr-only">Krikbuzz Live: every ball, every moment, every fan</h1>
      <MatchGate>
        {(match) => (
          <LiveScoreHero state={match}>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:gap-10">
              {match.innings.length > 0 && <InningsTrack innings={match.innings.at(-1)!} />}
              <LastSixBalls balls={match.recentBalls} />
              <Link to={matchPath()} className={buttonStyles()}>Open match centre<ArrowRight className="size-4" aria-hidden /></Link>
            </div>
          </LiveScoreHero>
        )}
      </MatchGate>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-6">
          {innings && <Card title="At the crease" bodyClassName="p-3 sm:p-4"><CreaseCard innings={innings} /></Card>}
          <Card title="Latest commentary" bodyClassName="" action={<SeeAll to={matchPath('commentary')} label="Full commentary" />}><CommentaryFeed limit={9} /></Card>
        </div>
        <div className="space-y-6">
          <PredictionCard />
          <AskPrompt />
          <Card title="Leaderboard" bodyClassName="" action={<SeeAll to={matchPath('leaderboard')} label="Full table" />}><Leaderboard limit={5} /></Card>
          <AdminControls />
        </div>
      </div>
      <RecentResults />
    </div>
  );
}
