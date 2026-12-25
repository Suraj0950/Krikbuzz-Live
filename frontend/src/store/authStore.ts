import type { PublicUser } from '@krikbuzz/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  token: string | null;
  user: PublicUser | null;
  setSession: (session: { token: string; user: PublicUser }) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: ({ token, user }) => set({ token, user }),
      clear: () => set({ token: null, user: null }),
    }),
    { name: 'krikbuzz-session', partialize: ({ token, user }) => ({ token, user }) },
  ),
);
