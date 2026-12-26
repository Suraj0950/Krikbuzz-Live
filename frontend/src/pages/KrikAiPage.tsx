import { KrikAiPanel } from '@/components/assistant/KrikAiPanel';
import { PageTitle } from '@/components/layout/PageTitle';

export default function KrikAiPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Ask the match">Scores, players, tactics and the chase, with the live scorecard in hand.</PageTitle>
      <KrikAiPanel />
    </div>
  );
}
