import { getTeam, type MatchState } from '@krikbuzz/shared';
import { Card } from '@/components/ui/Card';
import { CreaseCard } from '@/components/scoreboard/CreaseCard';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useFixture } from '@/hooks/useFanData';
import { AdminControls } from './AdminControls';
import { InningsSummaryCard } from './InningsSummaryCard';
import { MatchTimeline } from './MatchTimeline';
import { RunsPerOverChart } from './RunsPerOverChart';
import { RunWormChart } from './RunWormChart';

function FirstInningsSummary({ fixture }: { fixture: number }) {
  const { matchId } = useLiveMatch();
  const record = useFixture(matchId, fixture).data?.innings[0];
  return record ? <InningsSummaryCard record={record} /> : null;
}

/** Default export: loaded on demand because it brings in the charting library. */
export default function MatchOverview({ state }: { state: MatchState }) {
  const innings = state.innings.at(-1);
  if (!innings) return null;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-6">
        <Card title="At the crease" bodyClassName="p-3 sm:p-4"><CreaseCard innings={innings} /></Card>
        {state.innings.length === 2 && <FirstInningsSummary fixture={state.fixture} />}
        <Card title="Run progression"><RunWormChart innings={state.innings} /></Card>
        <Card title={`Runs per over, ${getTeam(innings.battingTeam).name}`}><RunsPerOverChart innings={innings} /></Card>
      </div>
      <div className="space-y-6">
        <AdminControls />
        <Card title="Key moments"><MatchTimeline /></Card>
      </div>
    </div>
  );
}
