import { loginSchema } from '@krikbuzz/shared';
import { Link, Navigate, useLocation } from 'react-router';
import { AuthForm } from '@/components/layout/AuthForm';
import { useStartSession } from '@/hooks/useSession';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';

export default function LoginPage() {
  const startSession = useStartSession();
  const location = useLocation();
  if (useAuthStore((auth) => auth.token)) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;
  return (
    <AuthForm
      title="Log in" subtitle="Your predictions, points and chat are waiting." submitLabel="Log in" schema={loginSchema}
      fields={[
        { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
        { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
      ]}
      onSubmit={async (values) => startSession(await api.login(values))}
      footer={<>New here? <Link to="/signup" state={location.state as unknown} className="font-semibold text-pitch hover:text-lime">Create an account</Link></>}
    />
  );
}
