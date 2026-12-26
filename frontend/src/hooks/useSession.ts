import type { PublicUser } from '@krikbuzz/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAssistantStore } from '@/store/assistantStore';
import { useAuthStore } from '@/store/authStore';

/** Stores a new session and returns the fan to the page that asked them to log in. */
export function useStartSession() {
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { from?: string } | null };
  return useCallback(
    async (session: { token: string; user: PublicUser }) => {
      useAuthStore.getState().setSession(session);
      await navigate(state?.from ?? '/', { replace: true });
    },
    [navigate, state],
  );
}

/** Clears personal data, the Krik AI conversation included, whenever the signed-in user changes. */
export function useSessionCacheReset(): void {
  const client = useQueryClient();
  useEffect(
    () =>
      useAuthStore.subscribe((next, previous) => {
        if (next.user?.id === previous.user?.id) return;
        useAssistantStore.getState().reset();
        client.removeQueries({ queryKey: ['predictions'] });
        void client.invalidateQueries({ queryKey: ['leaderboard'] });
      }),
    [client],
  );
}
