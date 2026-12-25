import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter } from 'react-router';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { Toaster } from '@/components/ui/Toaster';
import { FEATURED_MATCH_ID } from '@/constants/config';
import { LiveMatchProvider } from '@/context/LiveMatchProvider';
import { useSessionCacheReset } from '@/hooks/useSession';
import { AppRoutes } from '@/routes/AppRoutes';
import { ApiError } from '@/services/api';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      // Retry outages, not answers: a 4xx will be the same next time.
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

function Shell() {
  useSessionCacheReset();
  return (
    <LiveMatchProvider matchId={FEATURED_MATCH_ID}>
      <AppRoutes />
      <Toaster />
    </LiveMatchProvider>
  );
}

export const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter><Shell /></BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  </ErrorBoundary>
);
