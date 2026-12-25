import { getFixture } from '@krikbuzz/shared';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { PageTitle } from '@/components/layout/PageTitle';
import { InningsSummaryCard } from '@/components/match/InningsSummaryCard';
import { Scorecard } from '@/components/scoreboard/Scorecard';
import { ErrorState, LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useFixture } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';
import NotFoundPage from './NotFoundPage';

export default function FixturePage() {
  const { fixture: param } = useParams();
  const number = /^[1-9]\d{0,8}$/.test(param ?? '') ? Number(param) : null;
  return number === null ? <NotFoundPage /> : <FixtureDetail number={number} />;
}

function FixtureDetail({ number }: { number: number }) {
  const { matchId } = useLiveMatch();
  const query = useFixture(matchId, number);
  const { first, second, venue } = getFixture(number);
  const result = query.data?.innings.at(-1)?.result;
  return (
    <>
      <Link to="/results" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-pitch hover:text-lime"><ArrowLeft className="size-4" aria-hidden />All results</Link>
      <PageTitle title={`${first.name} v ${second.name}`}>{result ? `${result.summary}. Player of the match: ${result.playerOfTheMatch}.` : `Match ${number}, ${venue}`}</PageTitle>
      {query.isPending ? <LoadingBlock label="Loading scorecard" rows={8} />
        : query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        : <div className="space-y-6">{query.data.innings.map((record) => <div key={record.innings} className="space-y-6"><InningsSummaryCard record={record} /><Scorecard innings={record.scorecard} /></div>)}</div>}
    </>
  );
}
