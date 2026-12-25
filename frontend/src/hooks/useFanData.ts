import type { PredictionInput, SimulateInput } from '@krikbuzz/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/constants/queryKeys';
import { appendChatMessage } from '@/context/LiveMatchProvider';
import { api, ApiError } from '@/services/api';
import { useAuthStore } from '@/store/authStore';

export const useMyPredictions = (matchId: string) => {
  const isLoggedIn = useAuthStore((auth) => auth.token !== null);
  return useQuery({ queryKey: queryKeys.myPredictions(matchId), queryFn: () => api.myPredictions(matchId), enabled: isLoggedIn });
};

export function usePredict(matchId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PredictionInput) => api.predict(matchId, input),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.myPredictions(matchId) });
      void client.invalidateQueries({ queryKey: queryKeys.leaderboard(matchId) });
    },
  });
}

export const useLeaderboard = (matchId: string) =>
  useQuery({ queryKey: queryKeys.leaderboard(matchId), queryFn: () => api.leaderboard(matchId) });

export const useChat = (matchId: string) =>
  useQuery({ queryKey: queryKeys.chat(matchId), queryFn: () => api.chat(matchId), staleTime: Infinity, refetchOnReconnect: 'always' });

export function useSendChat(matchId: string) {
  const client = useQueryClient();
  return useMutation<Awaited<ReturnType<typeof api.sendChat>>, ApiError, string>({
    mutationFn: (text) => api.sendChat(matchId, text),
    onSuccess: ({ message }) => appendChatMessage(client, message),
  });
}

export const useHistory = (matchId: string) =>
  useInfiniteQuery({
    queryKey: queryKeys.history(matchId),
    queryFn: ({ pageParam }) => api.history(matchId, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => page.nextBefore ?? undefined,
  });

export const useFixture = (matchId: string, fixture: number) =>
  useQuery({ queryKey: queryKeys.fixture(matchId, fixture), queryFn: () => api.fixture(matchId, fixture) });

export const useSimulate = (matchId: string) => useMutation({ mutationFn: (input: SimulateInput) => api.simulate(matchId, input) });
