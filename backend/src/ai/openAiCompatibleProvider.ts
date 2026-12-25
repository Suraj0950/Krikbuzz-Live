import { z } from 'zod';
import { MAX_OUTPUT_TOKENS, postJson, type LlmProvider } from './provider';

const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});

/** Groq and OpenRouter both expose the OpenAI chat-completions shape. */
export function createOpenAiCompatibleProvider(options: {
  name: string;
  apiKey: string;
  model: string;
  baseUrl: string;
}): LlmProvider {
  return {
    name: options.name,
    model: options.model,
    async complete({ system, user, json }, signal) {
      const body = await postJson(
        `${options.baseUrl}/chat/completions`,
        { Authorization: `Bearer ${options.apiKey}` },
        {
          model: options.model,
          max_tokens: MAX_OUTPUT_TOKENS,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          ...(json && { response_format: { type: 'json_object' } }),
        },
        signal,
      );
      return responseSchema.parse(body).choices[0]!.message.content;
    },
  };
}
