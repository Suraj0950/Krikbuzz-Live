import type { MatchState } from '@krikbuzz/shared';
import { motion } from 'framer-motion';
import { lazy, Suspense, useEffect, useRef, type ComponentType } from 'react';
import { Navigate, NavLink, useParams } from 'react-router';
import { KrikAiPanel } from '@/components/assistant/KrikAiPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { CommentaryFeed } from '@/components/commentary/CommentaryFeed';
import { Leaderboard } from '@/components/leaderboard/Leaderboard';
import { useDocumentTitle } from '@/components/layout/PageTitle';
import { MatchGate } from '@/components/match/MatchGate';
import { PredictionCard } from '@/components/predictions/PredictionCard';
import { PredictionHistory } from '@/components/predictions/PredictionHistory';
import { ThisOver } from '@/components/scoreboard/BallStrips';
import { CompactScore } from '@/components/scoreboard/CompactScore';
import { LiveScoreHero } from '@/components/scoreboard/LiveScoreHero';
import { Scorecard } from '@/components/scoreboard/Scorecard';
import { Card } from '@/components/ui/Card';
import { LoadingBlock } from '@/components/ui/states';
import { matchPath } from '@/constants/config';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { cn } from '@/utils/cn';
import NotFoundPage from './NotFoundPage';

const MatchOverview = lazy(() => import('@/components/match/MatchOverview'));

type TabProps = { state: MatchState };

const TABS: Record<string, { label: string; Content: ComponentType<TabProps> }> = {
  overview: { label: 'Overview', Content: MatchOverview },
  commentary: { label: 'Commentary', Content: () => <Card title="Ball by ball" bodyClassName=""><CommentaryFeed /></Card> },
  scorecard: {
    label: 'Scorecard',
    Content: ({ state }) => <div className="space-y-6">{[...state.innings].reverse().map((innings) => <Scorecard key={innings.innings} innings={innings} />)}</div>,
  },
  predictions: { label: 'Predictions', Content: () => <div className="grid items-start gap-6 lg:grid-cols-2"><PredictionCard /><PredictionHistory /></div> },
  leaderboard: { label: 'Leaderboard', Content: () => <Card title="Prediction leaderboard" bodyClassName="" className="mx-auto max-w-3xl"><Leaderboard /></Card> },
  'fan-zone': { label: 'Fan zone', Content: () => <div className="grid gap-6 lg:grid-cols-2"><ChatPanel /><KrikAiPanel /></div> },
};

function MatchTabs({ current }: { current: string }) {
  const tabBar = useRef<HTMLElement>(null);
  // On a phone the tabs scroll sideways. Centre the current one without moving the page.
  useEffect(() => {
    const bar = tabBar.current;
    const active = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && active) bar.scrollLeft += active.getBoundingClientRect().left - bar.getBoundingClientRect().left - (bar.clientWidth - active.offsetWidth) / 2;
  }, [current]);
  return (
    <nav ref={tabBar} aria-label="Match sections" className="sticky top-18 z-30 mx-auto w-fit max-w-full overflow-x-auto rounded-full border border-white/10 bg-night/90 p-1 lg:bg-night/65 lg:backdrop-blur-xl [scrollbar-width:none]">
      <ul className="flex w-max gap-1">
        {Object.entries(TABS).map(([key, { label }]) => (
          <li key={key}>
            <NavLink to={matchPath(key === 'overview' ? '' : key)} end className={({ isActive }) =>
              cn('relative isolate block rounded-full px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors', isActive ? 'text-night' : 'text-ink/75 hover:text-ink')}>
              {({ isActive }) => (
                <>
                  {label}
                  {isActive && <motion.span layoutId="tab-pill" aria-hidden className="absolute inset-0 -z-10 rounded-full bg-pitch" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function MatchPage() {
  const { id, tab = 'overview' } = useParams();
  const { matchId } = useLiveMatch();
  const active = TABS[tab];
  useDocumentTitle(active?.label ?? 'Match centre');
  if (id !== matchId) return <NotFoundPage />;
  if (!active) return <Navigate to={matchPath()} replace />;

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Match centre</h1>
      <MatchGate>
        {(state) => (
          <>
            {tab === 'overview' ? (
              <LiveScoreHero state={state}>
                {state.innings.length > 0 && <ThisOver innings={state.innings.at(-1)!} balls={state.recentBalls} />}
              </LiveScoreHero>
            ) : <CompactScore state={state} />}
            <MatchTabs current={tab} />
            <Suspense fallback={<LoadingBlock label={`Loading ${active.label.toLowerCase()}`} />}>
              <div key={tab} className="animate-rise"><active.Content state={state} /></div>
            </Suspense>
          </>
        )}
      </MatchGate>
    </div>
  );
}
