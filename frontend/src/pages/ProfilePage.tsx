import { Navigate } from 'react-router';
import { FanPass } from '@/components/layout/FanPass';
import { PageTitle } from '@/components/layout/PageTitle';
import { WicketAlerts } from '@/components/layout/WicketAlerts';
import { PredictionHistory } from '@/components/predictions/PredictionHistory';
import { useAuthStore } from '@/store/authStore';

export default function ProfilePage() {
  const { user, clear } = useAuthStore();
  if (!user) return <Navigate to="/login" state={{ from: '/profile' }} replace />;
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="Your profile" />
      <div className="space-y-6">
        <FanPass user={user} onLogOut={clear} />
        <WicketAlerts />
        <PredictionHistory showStats={false} />
      </div>
    </div>
  );
}
