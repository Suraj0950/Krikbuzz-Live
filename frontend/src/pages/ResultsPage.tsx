import { History } from 'lucide-react';
import { FixtureCard } from '@/components/match/FixtureCard';
import { PageTitle } from '@/components/layout/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useHistory } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';

export default function ResultsPage() {
  const { matchId } = useLiveMatch();
  const query = useHistory(matchId);
  const fixtures = query.data?.pages.flatMap((page) => page.fixtures) ?? [];
  return (
    <>
      <PageTitle title="Results">Every finished match, with its full scorecard and innings highlights.</PageTitle>
      {query.isPending ? <LoadingBlock label="Loading results" />
        : query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        : fixtures.length === 0 ? <EmptyState icon={History} title="The first match is still being played">Its result will be here as soon as it ends.</EmptyState>
        : <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{fixtures.map((item) => <FixtureCard key={item.fixture} item={item} />)}</div>}
      {query.hasNextPage && <div className="mt-6 flex justify-center"><Button variant="secondary" isLoading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Load older results</Button></div>}
    </>
  );
}
