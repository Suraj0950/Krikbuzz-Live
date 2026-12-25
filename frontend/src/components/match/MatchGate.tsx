import type { MatchState } from '@krikbuzz/shared';
import type { ReactNode } from 'react';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useMatchStore } from '@/store/matchStore';

/** Shows loading and error states until there is a score, then renders with it. */
export function MatchGate({ children }: { children: (state: MatchState) => ReactNode }) {
  const { reload } = useLiveMatch();
  const state = useMatchStore((store) => store.state);
  const loadError = useMatchStore((store) => store.loadError);
  if (state) return children(state);
  if (loadError) return <div className="rounded-card border border-line/70 bg-card"><ErrorState message={loadError} onRetry={reload} /></div>;
  return <div role="status"><span className="sr-only">Loading the live score</span><Skeleton className="h-96 rounded-card" /></div>;
}
