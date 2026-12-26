import { ASK_HISTORY } from '@krikbuzz/shared';
import { create } from 'zustand';
import { api, ApiError, errorMessage } from '@/services/api';

export interface AssistantTurn {
  id: number;
  question: string;
  /** reading: fetching the scorecard. thinking: the question is with the AI. writing: the answer is arriving. */
  status: 'reading' | 'thinking' | 'writing' | 'answered' | 'failed';
  text: string;
  /** Computed from the recorded balls, or written by AI and then checked against the scorecard. */
  basis: 'computed' | 'checked' | null;
  isAiDown: boolean;
}

interface AssistantState {
  turns: AssistantTurn[];
  ask: (matchId: string, question: string) => Promise<void>;
  reset: () => void;
}

/** An answer that lands the instant a question is sent reads as canned, so the thinking always shows for a moment. */
const MIN_THINKING_MS = 1200;

let nextId = 1;

export const isBusy = (turn: AssistantTurn | undefined): boolean => turn !== undefined && turn.status !== 'answered' && turn.status !== 'failed';

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Kept in a store so a conversation survives moving between pages. */
export const useAssistantStore = create<AssistantState>()((set, get) => ({
  turns: [],
  async ask(matchId, question) {
    const id = nextId++;
    const askedAt = Date.now();
    const history = get()
      .turns.filter((turn) => turn.status === 'answered')
      .slice(-ASK_HISTORY.turns)
      .map((turn) => ({ question: turn.question, answer: turn.text.slice(0, ASK_HISTORY.answerLength) }));
    const update = (patch: Partial<AssistantTurn>) =>
      set(({ turns }) => ({ turns: turns.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)) }));
    set(({ turns }) => ({ turns: [...turns.slice(-29), { id, question, status: 'reading', text: '', basis: null, isAiDown: false }] }));
    try {
      for await (const event of api.askStream(matchId, { question, history })) {
        if (event.type === 'thinking') update({ status: 'thinking' });
        if (event.type === 'text') {
          await pause(askedAt + MIN_THINKING_MS - Date.now());
          update({ status: 'writing', text: event.text });
        }
        if (event.type === 'done') {
          update({ status: 'answered', basis: !event.grounded ? null : event.source === 'ai' ? 'checked' : 'computed', isAiDown: event.isAiDown });
          return;
        }
      }
      throw new ApiError(0, 'ANSWER_FAILED', 'The answer broke off. Please ask again.');
    } catch (error) {
      update({ status: 'failed', text: errorMessage(error) });
    }
  },
  reset: () => set({ turns: [] }),
}));
