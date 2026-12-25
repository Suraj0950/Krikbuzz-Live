import type { Ball, CommentaryItem } from '@krikbuzz/shared';
import { getTeam } from '@krikbuzz/shared';
import { MessageSquareText } from 'lucide-react';
import { Fragment, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { api, errorMessage } from '@/services/api';
import { useMatchStore } from '@/store/matchStore';
import { showToast } from '@/store/toastStore';
import { cn } from '@/utils/cn';
import { CommentaryRow } from './CommentaryRow';

const FILTERS = {
  all: { label: 'All balls', matches: () => true },
  boundaries: { label: 'Boundaries', matches: (ball: Ball) => ball.batRuns === 4 || ball.batRuns === 6 },
  wickets: { label: 'Wickets', matches: (ball: Ball) => ball.isWicket },
};
type Filter = keyof typeof FILTERS;

function OverDivider({ item, items }: { item: CommentaryItem; items: CommentaryItem[] }) {
  const { innings, over, battingTeam } = item.ball;
  const runs = items.filter(({ ball }) => ball.innings === innings && ball.over === over).reduce((sum, { ball }) => sum + ball.runs, 0);
  return (
    <li className="flex justify-between bg-stand px-4 py-2 text-sm sm:px-5">
      <span className="font-semibold">Over {over + 1}</span>
      <span className="text-muted">{getTeam(battingTeam).short}, {runs} {runs === 1 ? 'run' : 'runs'}</span>
    </li>
  );
}

export function CommentaryFeed({ limit }: { limit?: number }) {
  const { matchId, reload } = useLiveMatch();
  const { feed, feedStatus, olderBefore, mergeFeed } = useMatchStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const isPreview = limit !== undefined;

  if (feed.length === 0) {
    if (feedStatus === 'loading') return <LoadingBlock label="Loading commentary" className="p-5" />;
    if (feedStatus === 'error') return <ErrorState message="Commentary could not be loaded." onRetry={reload} />;
    return <EmptyState icon={MessageSquareText} title="No balls bowled yet">Commentary starts with the first delivery.</EmptyState>;
  }

  const loadOlder = async () => {
    if (!olderBefore) return;
    setIsLoadingOlder(true);
    try {
      const { items, nextBefore } = await api.commentary(matchId, olderBefore);
      mergeFeed(items, nextBefore);
    } catch (error) {
      showToast({ tone: 'error', title: 'Could not load older balls', detail: errorMessage(error) });
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const items = feed.filter(({ ball }) => FILTERS[filter].matches(ball)).slice(0, limit);
  return (
    <>
      {!isPreview && (
        <div role="group" aria-label="Filter commentary" className="flex gap-2 overflow-x-auto border-b border-line/60 px-4 py-3 sm:px-5">
          {(Object.keys(FILTERS) as Filter[]).map((key) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
              className={cn('h-9 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors', filter === key ? 'bg-pitch text-night' : 'bg-raised text-muted hover:text-ink')}>
              {FILTERS[key].label}
            </button>
          ))}
        </div>
      )}
      {items.length === 0 && <EmptyState icon={MessageSquareText} title={`No ${FILTERS[filter].label.toLowerCase()} in the loaded overs`}>Load older balls to look further back.</EmptyState>}
      <ol className="divide-y divide-line/40">
        {items.map((item, index) => {
          const previous = items[index - 1]?.ball;
          const startsOver = !isPreview && filter === 'all' && (previous?.over !== item.ball.over || previous.innings !== item.ball.innings);
          return (
            <Fragment key={item.ball.seq}>
              {startsOver && <OverDivider item={item} items={feed} />}
              <CommentaryRow item={item} />
            </Fragment>
          );
        })}
      </ol>
      {!isPreview && olderBefore && (
        <div className="flex justify-center border-t border-line/60 p-4">
          <Button variant="secondary" isLoading={isLoadingOlder} onClick={() => void loadOlder()}>Load older balls</Button>
        </div>
      )}
    </>
  );
}
