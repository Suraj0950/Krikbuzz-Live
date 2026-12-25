import type { LeaderboardEntry } from '@krikbuzz/shared';
import { Trophy } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useLeaderboard } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';
import { cn } from '@/utils/cn';

/** In display order: second, first, third. */
const PODIUM = [
  { index: 1, height: 'h-24', bar: 'bg-lime text-night' },
  { index: 0, height: 'h-32', bar: 'bg-pitch text-night' },
  { index: 2, height: 'h-20', bar: 'bg-raised text-ink' },
];

function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <ol className="grid grid-cols-3 items-end gap-3 px-4 pt-6 sm:gap-5 sm:px-10" aria-label="Top three">
      {PODIUM.map(({ index, height, bar }) => {
        const entry = entries[index];
        if (!entry) return <li key={index} aria-hidden />;
        return (
          <li key={entry.userId} className="min-w-0 text-center">
            <Avatar name={entry.username} className={cn('mx-auto', index === 0 ? 'size-16 text-lg' : 'size-12 text-sm')} />
            <p className="mt-2 truncate text-sm font-semibold">{entry.username}</p>
            <p className="mb-2 text-sm text-muted tabular-nums">{entry.totalPoints} pts</p>
            <div className={cn('grid place-items-center rounded-t-xl score-type text-5xl font-extrabold', height, bar)}><span className="sr-only">Rank </span>{entry.rank}</div>
          </li>
        );
      })}
    </ol>
  );
}

const MEDALS = ['bg-lime text-night', 'bg-pitch text-night', 'bg-line text-ink'];

function Row({ entry, isMe }: { entry: LeaderboardEntry; isMe: boolean }) {
  return (
    <tr className={isMe ? 'bg-pitch/10' : undefined}>
      <td className="py-3 pl-4 sm:pl-5"><span className={cn('grid size-7 place-items-center rounded-full score-type text-base font-bold', MEDALS[entry.rank - 1])}>{entry.rank}</span></td>
      <th scope="row" className="max-w-0 px-2 py-3 text-left font-semibold">
        <span className="flex items-center gap-2.5"><Avatar name={entry.username} className="size-8 text-xs" /><span className="truncate">{entry.username}{isMe && <span className="font-normal text-pitch"> (you)</span>}</span></span>
      </th>
      <td className="px-2 py-3 text-right tabular-nums text-muted">{entry.correctPredictions}/{entry.totalPredictions}</td>
      <td className="py-3 pr-4 pl-2 text-right score-type text-xl font-bold sm:pr-5">{entry.totalPoints}</td>
    </tr>
  );
}

export function Leaderboard({ limit }: { limit?: number }) {
  const { matchId } = useLiveMatch();
  const query = useLeaderboard(matchId);
  if (query.isPending) return <LoadingBlock label="Loading leaderboard" className="p-5" />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  const { leaderboard, me } = query.data;
  if (leaderboard.length === 0) return <EmptyState icon={Trophy} title="The top spot is open">Be the first fan to predict an over.</EmptyState>;

  const shown = leaderboard.slice(0, limit);
  const isMeHidden = me !== null && !shown.some((entry) => entry.userId === me.userId);
  return (
    <>
      {limit === undefined && <Podium entries={leaderboard} />}
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">Prediction leaderboard</caption>
        <thead className="border-b border-white/8 text-muted">
          <tr>
            <th scope="col" className="w-14 py-2.5 pl-4 text-left font-medium sm:pl-5">Rank</th>
            <th scope="col" className="px-2 py-2.5 text-left font-medium">Fan</th>
            <th scope="col" className="w-20 px-2 py-2.5 text-right font-medium">Correct</th>
            <th scope="col" className="w-20 py-2.5 pr-4 pl-2 text-right font-medium sm:pr-5">Points</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/6">
          {shown.map((entry) => <Row key={entry.userId} entry={entry} isMe={entry.userId === me?.userId} />)}
          {isMeHidden && <Row entry={me} isMe />}
        </tbody>
      </table>
    </>
  );
}
