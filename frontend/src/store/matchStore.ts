import { applyBalls, type Ball, type CommentaryItem, type CommentaryLine, type MatchState, type MatchSummary } from '@krikbuzz/shared';
import { create } from 'zustand';
import type { ConnectionStatus } from '@/services/matchSocket';

const MAX_FEED_ITEMS = 400;
const MAX_EARLY_LINES = 50;

interface MatchStore {
  matchId: string | null;
  name: string;
  state: MatchState | null;
  loadError: string | null;
  /** Set while the score comes from the offline cache. */
  cachedAt: string | null;
  connection: ConnectionStatus;
  viewers: number;
  /** Newest first. */
  feed: CommentaryItem[];
  feedStatus: 'loading' | 'ready' | 'error';
  olderBefore: number | null;
  /** Commentary that overtook its ball, which can happen while a gap is being replayed. */
  earlyLines: CommentaryLine[];
  /** The latest ball to celebrate; replayed balls never appear here. */
  liveBall: Ball | null;

  loadSnapshot: (match: MatchSummary, cachedAt: string | null) => void;
  applyDeliveries: (balls: Ball[], isReplay: boolean) => void;
  addCommentary: (line: CommentaryLine) => void;
  mergeFeed: (items: CommentaryItem[], olderBefore: number | null) => void;
  set: (patch: Partial<Pick<MatchStore, 'connection' | 'viewers' | 'loadError' | 'feedStatus'>>) => void;
}

function mergeItems(current: CommentaryItem[], incoming: CommentaryItem[]): CommentaryItem[] {
  const bySeq = new Map(current.map((item) => [item.ball.seq, item]));
  for (const item of incoming) {
    bySeq.set(item.ball.seq, { ball: item.ball, commentary: item.commentary ?? bySeq.get(item.ball.seq)?.commentary ?? null });
  }
  return [...bySeq.values()].sort((a, b) => b.ball.seq - a.ball.seq);
}

export const useMatchStore = create<MatchStore>()((set) => ({
  matchId: null,
  name: '',
  state: null,
  loadError: null,
  cachedAt: null,
  connection: 'connecting',
  viewers: 0,
  feed: [],
  feedStatus: 'loading',
  olderBefore: null,
  earlyLines: [],
  liveBall: null,

  loadSnapshot: (match, cachedAt) =>
    set({ matchId: match.id, name: match.name, state: match.state, cachedAt, loadError: null }),

  /** Runs the same scoring engine as the server, so the score is exact without refetching. */
  applyDeliveries: (balls, isReplay) =>
    set((store) => {
      if (!store.state) return store;
      const incoming = balls.map((ball): CommentaryItem => ({
        ball,
        commentary: store.earlyLines.find((line) => line.seq === ball.seq) ?? null,
      }));
      return {
        state: applyBalls(store.state, balls),
        cachedAt: null,
        feed: mergeItems(store.feed, incoming).slice(0, MAX_FEED_ITEMS),
        liveBall: isReplay ? store.liveBall : (balls.at(-1) ?? null),
      };
    }),

  addCommentary: (line) =>
    set(({ feed, earlyLines }) =>
      feed.some((item) => item.ball.seq === line.seq)
        ? { feed: feed.map((item) => (item.ball.seq === line.seq ? { ...item, commentary: line } : item)) }
        : { earlyLines: [...earlyLines, line].slice(-MAX_EARLY_LINES) },
    ),

  mergeFeed: (items, olderBefore) => set(({ feed }) => ({ feed: mergeItems(feed, items), olderBefore, feedStatus: 'ready' })),

  set: (patch) => set(patch),
}));

export const useInnings = () => useMatchStore((store) => store.state?.innings.at(-1) ?? null);
