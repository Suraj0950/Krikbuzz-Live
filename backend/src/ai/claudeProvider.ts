import Anthropic from '@anthropic-ai/sdk';
import type { LlmProvider } from './provider';

/** Commentary alone is about 34,000 requests a day, so the short jobs always use the cheapest model. */
const SHORT_JOB_MODEL = 'claude-haiku-5-5';
/** Thinking counts towards these too. Low enough that one request can never cost much. */
const MAX_TOKENS = { shortJob: 1000, conversation: 4000 };
/** Models that can hand a question their safety checks wrongly decline to another model. */
const CAN_FALL_BACK = /^claude-(?:(?:opus|fable)-5|sonnet-5-)/;

/** `model` holds the conversations with fans. */
export function createClaudeProvider(options: { apiKey: string; model: string; baseUrl?: string }): LlmProvider {
  const client = new Anthropic({ apiKey: options.apiKey, maxRetries: 1, ...(options.baseUrl && { baseURL: options.baseUrl }) });

  async function send(model: string, maxTokens: number, system: string, messages: Anthropic.Beta.BetaMessageParam[], signal: AbortSignal): Promise<string> {
    const reply = await client.beta.messages.create(
      {
        model,
        max_tokens: maxTokens,
        system,
        messages,
        // Answers come from supplied facts, so speed matters more than deep reasoning.
        output_config: { effort: 'low' },
        ...(CAN_FALL_BACK.test(model) && { betas: ['server-side-fallback-2026-07-01' as const], fallbacks: 'default' as const }),
      },
      { signal },
    );
    // Refused and cut-off replies can hold half a sentence.
    if (reply.stop_reason !== 'end_turn') throw new Error(`Claude stopped early: ${reply.stop_reason}`);
    return reply.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  }

  return {
    name: 'claude',
    model: options.model,
    async complete({ system, user, json }, signal) {
      const text = await send(SHORT_JOB_MODEL, MAX_TOKENS.shortJob, system, [{ role: 'user', content: user }], signal);
      return json ? text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '') : text;
    },
    converse: ({ system, messages }, signal) => send(options.model, MAX_TOKENS.conversation, system, messages, signal),
  };
}
