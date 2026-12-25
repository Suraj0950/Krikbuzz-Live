import { KrikAiPanel } from '@/components/assistant/KrikAiPanel';
import { PageTitle } from '@/components/layout/PageTitle';

export default function KrikAiPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Ask the match">Scores, players, partnerships and the chase, answered from what has actually been bowled.</PageTitle>
      <KrikAiPanel />
    </div>
  );
}
