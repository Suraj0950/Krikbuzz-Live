import type { Env } from '../config/env';
import { createGeminiProvider } from './geminiProvider';
import { createOpenAiCompatibleProvider } from './openAiCompatibleProvider';

export type AiPurpose = 'commentary' | 'moderation' | 'classification' | 'answer' | 'summary';

export interface LlmRequest {
  purpose: AiPurpose;
  system: string;
  user: string;
  json?: boolean;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  complete(request: LlmRequest, signal: AbortSignal): Promise<string>;
}

/** Includes headroom for models that spend output tokens on internal reasoning. */
export const MAX_OUTPUT_TOKENS = 1000;

export async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
  // The body may echo the request, so only the status is surfaced.
  if (!response.ok) throw new Error(`AI provider responded with HTTP ${response.status}`);
  return response.json();
}

export function createProvider(env: Env): LlmProvider | null {
  const { AI_PROVIDER: provider, AI_API_KEY: apiKey, AI_MODEL: model, AI_BASE_URL: baseUrl } = env;
  if (provider === 'none' || !apiKey) return null;
  switch (provider) {
    case 'gemini':
      return createGeminiProvider({
        apiKey,
        model: model ?? 'gemini-3.5-flash-lite',
        baseUrl: baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta',
      });
    case 'groq':
      return createOpenAiCompatibleProvider({
        name: 'groq',
        apiKey,
        model: model ?? 'openai/gpt-oss-20b',
        baseUrl: baseUrl ?? 'https://api.groq.com/openai/v1',
      });
    case 'openrouter':
      return createOpenAiCompatibleProvider({
        name: 'openrouter',
        apiKey,
        model: model ?? 'openai/gpt-oss-20b',
        baseUrl: baseUrl ?? 'https://openrouter.ai/api/v1',
      });
  }
}
