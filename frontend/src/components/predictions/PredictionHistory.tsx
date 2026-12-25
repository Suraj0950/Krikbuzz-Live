import { describeOver, type Prediction, type PredictionStats } from '@krikbuzz/shared';
import { Target } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useMyPredictions } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';

export function PredictionStatsGrid({ stats }: { stats: PredictionStats }) {
  const items = [['Points', stats.points], ['Exact', stats.correct], ['Close', stats.adjacent], ['Accuracy', `${stats.accuracy}%`]] as const;
  return (
    <dl className="grid grid-cols-4 gap-2 rounded-xl bg-stand px-2 py-4 text-center">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-xs text-muted sm:text-sm">{label}</dt>
          <dd className="font-display text-xl font-bold tabular-nums sm:text-2xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Outcome({ prediction }: { prediction: Prediction }) {
  if (prediction.status === 'open') return <Badge>Waiting</Badge>;
  if (prediction.status === 'void') return <Badge>Not bowled</Badge>;
  return <Badge tone={prediction.points === 10 ? 'pitch' : prediction.points > 0 ? 'lime' : 'neutral'}>{prediction.points > 0 ? `+${prediction.points}` : '0'} points</Badge>;
}

export function PredictionHistory() {
  const { matchId } = useLiveMatch();
  const query = useMyPredictions(matchId);
  if (query.fetchStatus === 'idle' && query.isPending) return null; // Logged out.
  return (
    <Card title="Your predictions">
      {query.isPending ? <LoadingBlock label="Loading your predictions" />
        : query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        : query.data.predictions.length === 0 ? <EmptyState icon={Target} title="No predictions yet">Call the next over to get on the leaderboard.</EmptyState>
        : (
          <>
            <PredictionStatsGrid stats={query.data.stats} />
            <ul className="mt-3 divide-y divide-line/50">
              {query.data.predictions.map((prediction) => (
                <li key={prediction.id} className="flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{describeOver(prediction)}</p>
                    <p className="text-muted">You said {prediction.bucket}{prediction.overRuns !== null && `, it went for ${prediction.overRuns}`}</p>
                  </div>
                  <Outcome prediction={prediction} />
                </li>
              ))}
            </ul>
          </>
        )}
    </Card>
  );
}
