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

export default function MatchPage() {
  const tabBar = useRef<HTMLElement>(null);
  const { id, tab = 'overview' } = useParams();
  const { matchId } = useLiveMatch();
  const active = TABS[tab];
  useDocumentTitle(active?.label ?? 'Match centre');
  // On a phone the tabs scroll sideways; keep the current one in view.
  useEffect(() => {
    tabBar.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [tab]);
  if (id !== matchId) return <NotFoundPage />;
  if (!active) return <Navigate to={matchPath()} replace />;

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Match centre</h1>
      <MatchGate>
        {(state) => (
          <>
            {tab === 'overview' ? (
              <LiveScoreHero state={state}>
                {state.innings.length > 0 && <ThisOver innings={state.innings.at(-1)!} balls={state.recentBalls} />}
              </LiveScoreHero>
            ) : <CompactScore state={state} />}
            <nav ref={tabBar} aria-label="Match sections" className="sticky top-16 z-30 -mx-4 overflow-x-auto border-b border-line/70 bg-night/90 px-4 backdrop-blur-lg sm:mx-0 sm:px-0">
              <ul className="flex w-max gap-1">
                {Object.entries(TABS).map(([key, { label }]) => (
                  <li key={key}>
                    <NavLink to={matchPath(key === 'overview' ? '' : key)} end className={({ isActive }) =>
                      cn('relative block px-3.5 py-3.5 text-sm font-semibold transition-colors', isActive ? 'text-ink' : 'text-muted hover:text-ink')}>
                      {({ isActive }) => (
                        <>
                          {label}
                          {isActive && <motion.span layoutId="tab-line" aria-hidden className="absolute inset-x-3 bottom-0 h-0.75 rounded-t-full bg-pitch" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <Suspense fallback={<LoadingBlock label={`Loading ${active.label.toLowerCase()}`} />}>
              <active.Content state={state} />
            </Suspense>
          </>
        )}
      </MatchGate>
    </div>
  );
}
