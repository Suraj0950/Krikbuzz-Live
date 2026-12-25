import { LogOut } from 'lucide-react';
import { Navigate } from 'react-router';
import { PageTitle } from '@/components/layout/PageTitle';
import { WicketAlerts } from '@/components/layout/WicketAlerts';
import { PredictionHistory } from '@/components/predictions/PredictionHistory';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useLeaderboard } from '@/hooks/useFanData';
import { useAuthStore } from '@/store/authStore';

export default function ProfilePage() {
  const { user, clear } = useAuthStore();
  const { matchId } = useLiveMatch();
  const me = useLeaderboard(matchId).data?.me;
  if (!user) return <Navigate to="/login" state={{ from: '/profile' }} replace />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Your profile" />
      <div className="space-y-6">
        <section aria-label="Account" className="flex flex-wrap items-center gap-4 rounded-card border border-line/70 bg-card p-5 shadow-card">
          <Avatar name={user.name} className="size-16 text-xl" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-display text-xl font-semibold">{user.name}<Badge tone={user.role === 'admin' ? 'lime' : 'pitch'}>{user.role === 'admin' ? 'Admin' : 'Fan'}</Badge></p>
            <p className="truncate text-sm text-muted">{user.email}</p>
            {me && <p className="mt-1 text-sm">Rank <strong className="tabular-nums">{me.rank}</strong> on the leaderboard</p>}
          </div>
          <Button variant="secondary" onClick={clear}><LogOut className="size-4" aria-hidden />Log out</Button>
        </section>
        <WicketAlerts />
        <PredictionHistory />
      </div>
    </div>
  );
}
