import { z } from 'zod';
import { MAX_OUTPUT_TOKENS, postJson, type LlmProvider } from './provider';

const responseSchema = z.object({
  candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }) })).min(1),
});

export function createGeminiProvider(options: { apiKey: string; model: string; baseUrl: string }): LlmProvider {
  return {
    name: 'gemini',
    model: options.model,
    async complete({ system, user, json }, signal) {
      const body = await postJson(
        `${options.baseUrl}/models/${encodeURIComponent(options.model)}:generateContent`,
        { 'x-goog-api-key': options.apiKey },
        {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: {
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            ...(json && { responseMimeType: 'application/json' }),
          },
        },
        signal,
      );
      return responseSchema.parse(body).candidates[0]!.content.parts.map((part) => part.text ?? '').join('');
    },
  };
}
