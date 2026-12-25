import { create } from 'zustand';
import { api, errorMessage } from '@/services/api';

export interface AssistantTurn {
  id: number;
  question: string;
  status: 'thinking' | 'answered' | 'failed';
  text: string;
  isGrounded: boolean;
}

interface AssistantState {
  turns: AssistantTurn[];
  ask: (matchId: string, question: string) => Promise<void>;
}

let nextId = 1;

/** Kept in a store so a conversation survives moving between pages. */
export const useAssistantStore = create<AssistantState>()((set) => ({
  turns: [],
  async ask(matchId, question) {
    const id = nextId++;
    const update = (patch: Partial<AssistantTurn>) =>
      set(({ turns }) => ({ turns: turns.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)) }));
    set(({ turns }) => ({ turns: [...turns.slice(-29), { id, question, status: 'thinking', text: '', isGrounded: false }] }));
    try {
      const { answer, grounded } = await api.ask(matchId, question);
      update({ status: 'answered', text: answer, isGrounded: grounded });
    } catch (error) {
      update({ status: 'failed', text: errorMessage(error) });
    }
  },
}));
