import type { SimulatedOutcome } from '@krikbuzz/shared';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useSimulate } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { showToast } from '@/store/toastStore';

const ACTIONS: { outcome: SimulatedOutcome; count: number; label: string }[] = [
  { outcome: 'random', count: 1, label: 'Bowl a ball' },
  { outcome: 'random', count: 6, label: 'Bowl six' },
  { outcome: 'four', count: 1, label: 'Four' },
  { outcome: 'six', count: 1, label: 'Six' },
  { outcome: 'wicket', count: 1, label: 'Wicket' },
  { outcome: 'noball', count: 1, label: 'No-ball' },
];

/** Visible to admins only; the server checks the role again on every request. */
export function AdminControls() {
  const { matchId } = useLiveMatch();
  const isAdmin = useAuthStore((auth) => auth.user?.role === 'admin');
  const simulate = useSimulate(matchId);
  if (!isAdmin) return null;
  return (
    <Card title="Match control">
      <p className="mb-3 text-sm text-muted">Bowl extra deliveries now. Every connected fan sees them.</p>
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(({ outcome, count, label }) => (
          <Button key={label} size="sm" variant="secondary" disabled={simulate.isPending}
            onClick={() => simulate.mutate({ outcome, count }, { onError: (error) => showToast({ tone: 'error', title: 'Could not bowl', detail: errorMessage(error) }) })}>
            {label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
