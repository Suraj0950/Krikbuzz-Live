import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import HomePage from '@/pages/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';

const MatchPage = lazy(() => import('@/pages/MatchPage'));
const ResultsPage = lazy(() => import('@/pages/ResultsPage'));
const FixturePage = lazy(() => import('@/pages/FixturePage'));
const KrikAiPage = lazy(() => import('@/pages/KrikAiPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const SignupPage = lazy(() => import('@/pages/SignupPage'));

export const AppRoutes = () => (
  <Routes>
    <Route element={<AppShell />}>
      <Route index element={<HomePage />} />
      <Route path="match/:id/:tab?" element={<MatchPage />} />
      <Route path="results" element={<ResultsPage />} />
      <Route path="results/:fixture" element={<FixturePage />} />
      <Route path="krik-ai" element={<KrikAiPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="signup" element={<SignupPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
);
