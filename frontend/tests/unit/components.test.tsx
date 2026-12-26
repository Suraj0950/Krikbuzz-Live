import { applyBalls, createMatchState, signupSchema, type AskEvent } from '@krikbuzz/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KrikAiPanel } from '@/components/assistant/KrikAiPanel';
import { ChatComposer } from '@/components/chat/ChatComposer';
import { AuthForm } from '@/components/layout/AuthForm';
import { PredictionCard } from '@/components/predictions/PredictionCard';
import { LiveScoreHero } from '@/components/scoreboard/LiveScoreHero';
import { api, ApiError } from '@/services/api';
import { useAssistantStore } from '@/store/assistantStore';
import { useAuthStore } from '@/store/authStore';
import { useMatchStore } from '@/store/matchStore';
import { ball } from './fixtures';

vi.mock('@/context/LiveMatchProvider', () => ({ useLiveMatch: () => ({ matchId: 'demo', reload: () => undefined }), appendChatMessage: () => undefined }));

const show = (children: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>);

const state = applyBalls(createMatchState('demo'), [ball(1, { runs: 4, batRuns: 4 }), ball(2, { runs: 6, batRuns: 6 })]);
const logIn = () => useAuthStore.setState({ token: 't', user: { id: 'u1', name: 'Fan', email: 'f@x.y', role: 'fan' } });

beforeEach(() => {
  useAuthStore.setState({ token: null, user: null });
  useMatchStore.setState({ state, cachedAt: null });
  vi.spyOn(api, 'myPredictions').mockResolvedValue({ predictions: [], stats: { total: 0, scored: 0, correct: 0, adjacent: 0, points: 0, accuracy: 0 } });
});

describe('LiveScoreHero', () => {
  it('shows the score, overs and run rate', () => {
    show(<LiveScoreHero state={state} />);
    expect(screen.getByTestId('score').textContent).toBe('10/0');
    expect(screen.getByTestId('overs').textContent).toBe('0.2');
    expect(screen.getByText('30.00')).toBeTruthy();
  });

  it('says when the score is saved rather than live', () => {
    useMatchStore.setState({ cachedAt: '2026-01-01T10:00:00Z' });
    show(<LiveScoreHero state={state} />);
    expect(screen.getByText(/^Saved/)).toBeTruthy();
    expect(screen.queryByText('LIVE')).toBeNull();
  });
});

describe('PredictionCard', () => {
  it('offers login to visitors', () => {
    show(<PredictionCard />);
    expect(screen.getByRole('link', { name: 'Log in to predict' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /6-10/ })).toHaveProperty('disabled', true);
  });

  it('submits the chosen range for the next over', async () => {
    logIn();
    const predict = vi.spyOn(api, 'predict').mockResolvedValue({} as never);
    show(<PredictionCard />);
    expect(screen.getByText('Locks in 4 balls')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /11\+/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit prediction' }));
    expect(predict).toHaveBeenCalledWith('demo', { innings: 1, over: 1, bucket: '11+' });
  });
});

describe('ChatComposer', () => {
  const sendFailing = async (error: ApiError) => {
    logIn();
    vi.spyOn(api, 'sendChat').mockRejectedValue(error);
    show(<ChatComposer />);
    await userEvent.type(screen.getByLabelText('Your message'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
  };

  it('explains a blocked message and keeps the text for editing', async () => {
    await sendFailing(new ApiError(422, 'MESSAGE_BLOCKED', 'Your message was blocked'));
    expect((await screen.findByRole('alert')).textContent).toContain('Your message was blocked');
    expect(screen.getByLabelText('Your message')).toHaveProperty('value', 'hello');
  });

  it('counts down after a rate limit', async () => {
    await sendFailing(new ApiError(429, 'RATE_LIMITED', 'Slow down', { retryAfterSeconds: 7 }));
    expect(await screen.findByText(/send again in 7 seconds/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send message' })).toHaveProperty('disabled', true);
  });
});

describe('AuthForm', () => {
  const fields = [
    { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
    { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
    { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
  ] as const;
  const form = (onSubmit: () => Promise<void>) =>
    show(<AuthForm title="Join" subtitle="" submitLabel="Create account" fields={[...fields]} schema={signupSchema} onSubmit={onSubmit} footer={null} />);

  it('validates before calling the server and focuses the first problem', async () => {
    const onSubmit = vi.fn();
    form(onSubmit);
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a valid email address')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Email'));
  });

  it('shows server errors and toggles password visibility', async () => {
    form(() => Promise.reject(new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists')));
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveProperty('type', 'text');
    await act(() => userEvent.click(screen.getByRole('button', { name: 'Create account' })));
    expect(screen.getByRole('alert').textContent).toContain('already exists');
  });
});

describe('Krik AI', () => {
  const reply = (...events: AskEvent[]) =>
    vi.spyOn(api, 'askStream').mockImplementation(async function* () {
      yield* events;
    });
  const ask = async (question: string) => {
    await userEvent.type(screen.getByLabelText('Your question'), question);
    await userEvent.click(screen.getByRole('button', { name: 'Ask question' }));
  };
  beforeEach(() => {
    logIn();
    useAssistantStore.getState().reset();
  });

  it('asks visitors to log in instead of sending a question', async () => {
    useAuthStore.setState({ token: null, user: null });
    const stream = reply();
    show(<KrikAiPanel />);
    expect(screen.queryByLabelText('Your question')).toBeNull();
    expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Who is the top scorer?' }));
    expect(stream).not.toHaveBeenCalled();
  });

  it('thinks before it answers, then sends the conversation with a follow-up', async () => {
    const stream = reply({ type: 'thinking' }, { type: 'text', text: 'Asha leads.' }, { type: 'done', source: 'ai', grounded: true, isAiDown: false });
    show(<KrikAiPanel />);
    await ask('Who leads?');
    expect(screen.getByText('Thinking it through')).toBeTruthy();
    expect(await screen.findByText('Asha leads.', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText('Figures checked against the scorecard')).toBeTruthy();
    await ask('And who is second?');
    expect(stream.mock.lastCall?.[1]).toEqual({ question: 'And who is second?', history: [{ question: 'Who leads?', answer: 'Asha leads.' }] });
  });

  it('offers to ask again when an answer breaks off', async () => {
    reply({ type: 'thinking' }, { type: 'text', text: 'Half an ans' });
    show(<KrikAiPanel />);
    await ask('Who leads?');
    expect(await screen.findByRole('button', { name: 'Ask again' }, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByText(/Half an ans/)).toBeNull();
  });
});
