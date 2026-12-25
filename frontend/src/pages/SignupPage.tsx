import { signupSchema } from '@krikbuzz/shared';
import { Link, Navigate, useLocation } from 'react-router';
import { AuthForm } from '@/components/layout/AuthForm';
import { useStartSession } from '@/hooks/useSession';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';

export default function SignupPage() {
  const startSession = useStartSession();
  const location = useLocation();
  if (useAuthStore((auth) => auth.token)) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;
  return (
    <AuthForm
      title="Create your account" subtitle="Predict overs, climb the table and join the fan chat." submitLabel="Create account" schema={signupSchema}
      fields={[
        { name: 'name', label: 'Name', type: 'text', autoComplete: 'name', hint: 'Shown in chat and on the leaderboard.' },
        { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
        { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters.' },
      ]}
      onSubmit={async (values) => startSession(await api.signup(values))}
      footer={<>Already have an account? <Link to="/login" state={location.state as unknown} className="font-semibold text-pitch hover:text-lime">Log in</Link></>}
    />
  );
}
