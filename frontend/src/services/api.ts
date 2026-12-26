import type {
  ApiErrorBody, AskChatInput, AskEvent, Ball, ChatMessage, CommentaryItem, FixtureHistoryItem, InningsRecord, LeaderboardEntry,
  LoginInput, MatchSummary, Prediction, PredictionInput, PredictionStats, PublicUser, SignupInput, SimulateInput,
} from '@krikbuzz/shared';
import { API_BASE } from '@/constants/config';
import { useAuthStore } from '@/store/authStore';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const errorMessage = (error: unknown): string =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
}

async function send(path: string, { method = 'GET', body }: RequestOptions): Promise<Response> {
  const token = useAuthStore.getState().token;
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', "Can't reach Krikbuzz. Check your connection and try again.");
  }
  if (response.ok) return response;

  const { error } = ((await response.json().catch(() => ({}))) as Partial<ApiErrorBody>);
  // An expired session: drop it so the interface offers to log in again.
  if (response.status === 401 && token) useAuthStore.getState().clear();
  throw new ApiError(response.status, error?.code ?? 'UNKNOWN', error?.message ?? 'The server could not complete that request.', error?.details);
}

async function json<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await (await send(path, options)).json()) as T;
}

interface Session {
  token: string;
  user: PublicUser;
}

const match = (id: string, rest = ''): string => `/matches/${encodeURIComponent(id)}${rest}`;

export const api = {
  signup: (body: SignupInput) => json<Session>('/auth/signup', { method: 'POST', body }),
  login: (body: LoginInput) => json<Session>('/auth/login', { method: 'POST', body }),

  async match(id: string): Promise<{ match: MatchSummary; cachedAt: string | null }> {
    const response = await send(match(id), {});
    const { match: summary } = (await response.json()) as { match: MatchSummary };
    return { match: summary, cachedAt: response.headers.get('X-Krik-Cached-At') };
  },
  commentary: (id: string, before?: number) =>
    json<{ items: CommentaryItem[]; nextBefore: number | null }>(match(id, `/commentary?limit=40${before ? `&before=${before}` : ''}`)),
  history: (id: string, before?: number) =>
    json<{ fixtures: FixtureHistoryItem[]; nextBefore: number | null }>(match(id, `/history?limit=9${before ? `&before=${before}` : ''}`)),
  fixture: (id: string, fixture: number) => json<{ fixture: number; innings: InningsRecord[] }>(match(id, `/fixtures/${fixture}`)),
  simulate: (id: string, body: SimulateInput) => json<{ balls: Ball[] }>(match(id, '/simulate'), { method: 'POST', body }),

  predict: (id: string, body: PredictionInput) => json<{ prediction: Prediction }>(match(id, '/predictions'), { method: 'POST', body }),
  myPredictions: (id: string) => json<{ predictions: Prediction[]; stats: PredictionStats }>(match(id, '/predictions/me')),
  leaderboard: (id: string) => json<{ leaderboard: LeaderboardEntry[]; me: LeaderboardEntry | null }>(match(id, '/leaderboard')),

  chat: (id: string) => json<{ messages: ChatMessage[] }>(match(id, '/chat?limit=50')),
  sendChat: (id: string, text: string) => json<{ message: ChatMessage }>(match(id, '/chat'), { method: 'POST', body: { text } }),
  /** Yields each event of Krik AI's reply as the server sends it. */
  async *askStream(id: string, body: AskChatInput): AsyncGenerator<AskEvent> {
    const response = await send(match(id, '/ask/stream'), { method: 'POST', body });
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop()!;
      for (const event of events) yield JSON.parse(event.slice('data: '.length)) as AskEvent;
    }
  },

  pushKey: () => json<{ publicKey: string | null }>('/push/key'),
  pushSubscribe: (subscription: PushSubscriptionJSON) => send('/push/subscriptions', { method: 'POST', body: subscription }),
  pushUnsubscribe: (endpoint: string) => send('/push/subscriptions', { method: 'DELETE', body: { endpoint } }),
};
