import type { ChatMessage, Prediction, PredictionStats, ServerFrame } from '@krikbuzz/shared';
import { describeOver } from '@krikbuzz/shared';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, errorMessage } from '@/services/api';
import { MatchSocket } from '@/services/matchSocket';
import { useMatchStore } from '@/store/matchStore';
import { showToast } from '@/store/toastStore';
import { queryKeys } from '@/constants/queryKeys';

interface LiveMatch {
  matchId: string;
  /** Reloads the snapshot and reopens the live connection. */
  reload: () => void;
}

const LiveMatchContext = createContext<LiveMatch | null>(null);

export function useLiveMatch(): LiveMatch {
  const value = use(LiveMatchContext);
  if (!value) throw new Error('useLiveMatch must be used inside LiveMatchProvider');
  return value;
}

export function appendChatMessage(client: QueryClient, message: ChatMessage): void {
  client.setQueryData<{ messages: ChatMessage[] }>(queryKeys.chat(message.matchId), (current) => {
    if (!current || current.messages.some(({ id }) => id === message.id)) return current;
    return { messages: [...current.messages, message].slice(-200) };
  });
}

async function announceResult(client: QueryClient, matchId: string, innings: number, over: number): Promise<void> {
  const queryKey = queryKeys.myPredictions(matchId);
  const hasPick = client
    .getQueryData<{ predictions: Prediction[]; stats: PredictionStats }>(queryKey)
    ?.predictions.some((prediction) => prediction.innings === innings && prediction.over === over);
  if (!hasPick) return;
  const { predictions } = await client.fetchQuery({ queryKey, queryFn: () => api.myPredictions(matchId) });
  const result = predictions.find((prediction) => prediction.innings === innings && prediction.over === over);
  if (result?.status !== 'scored') return;
  showToast({
    tone: result.points > 0 ? 'success' : 'info',
    title: result.points > 0 ? `+${result.points} points` : 'No points this time',
    detail: `${describeOver(result)} went for ${result.overRuns}. You picked ${result.bucket}.`,
  });
}

/** Owns the live connection for the whole app: one snapshot, one socket, one source of truth. */
export function LiveMatchProvider({ matchId, children }: { matchId: string; children: ReactNode }) {
  const client = useQueryClient();
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => setGeneration((value) => value + 1), []);

  useEffect(() => {
    let socket: MatchSocket | null = null;
    let isCancelled = false;
    let retry: number | undefined;
    const store = useMatchStore.getState();

    let hasSynced = false;

    const loadCommentary = () =>
      api.commentary(matchId).then(({ items, nextBefore }) => {
        if (!isCancelled) store.mergeFeed(items, useMatchStore.getState().olderBefore ?? nextBefore);
      });

    const handleFrame = (frame: Exclude<ServerFrame, { type: 'ball' }>) => {
      switch (frame.type) {
        case 'welcome':
          if (frame.data.reset) reload();
          break;
        case 'synced':
          // Balls are replayed by the server; chat and commentary sent while away are fetched.
          if (hasSynced) {
            void client.invalidateQueries({ queryKey: queryKeys.chat(matchId) });
            void loadCommentary().catch(() => undefined);
          }
          hasSynced = true;
          break;
        case 'heartbeat':
          store.set({ viewers: frame.data.viewers });
          break;
        case 'commentary':
          store.addCommentary(frame.data);
          break;
        case 'chat':
          appendChatMessage(client, frame.data);
          break;
        case 'over_settled':
          void client.invalidateQueries({ queryKey: queryKeys.leaderboard(matchId) });
          void announceResult(client, matchId, frame.data.innings, frame.data.over).catch(() => undefined);
          break;
        case 'innings_summary':
          void client.invalidateQueries({ queryKey: queryKeys.history(matchId) });
          void client.invalidateQueries({ queryKey: queryKeys.fixture(matchId, frame.data.fixture) });
          break;
      }
    };

    const start = async () => {
      try {
        const { match, cachedAt } = await api.match(matchId);
        if (isCancelled) return;
        store.loadSnapshot(match, cachedAt);
        socket = new MatchSocket(matchId, match.state.lastSeq, {
          onBalls: (balls, isReplay) => {
            try {
              store.applyDeliveries(balls, isReplay);
            } catch {
              reload();
            }
          },
          onFrame: handleFrame,
          onStatus: (connection) => store.set({ connection }),
        });
      } catch (error) {
        if (isCancelled) return;
        store.set({ loadError: errorMessage(error), connection: 'offline' });
        retry = window.setTimeout(reload, 5000);
      }
    };
    void start();
    loadCommentary().catch(() => !isCancelled && store.set({ feedStatus: 'error' }));

    return () => {
      isCancelled = true;
      window.clearTimeout(retry);
      socket?.stop();
    };
  }, [client, generation, matchId, reload]);

  const value = useMemo(() => ({ matchId, reload }), [matchId, reload]);
  return <LiveMatchContext value={value}>{children}</LiveMatchContext>;
}
