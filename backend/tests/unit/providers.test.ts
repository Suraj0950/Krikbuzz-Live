import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createProvider, type LlmRequest } from '../../src/ai/provider';
import { loadEnv } from '../../src/config/env';

/** A local stand-in that records requests and answers in each provider's documented format. */
let server: Server;
let baseUrl: string;
let seen: { url: string; headers: IncomingHttpHeaders; body: Record<string, unknown> };
let reply: { status: number; body: unknown; delayMs?: number };

beforeAll(async () => {
  server = createServer((request, response) => {
    let raw = '';
    request.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    request.on('end', () => {
      seen = { url: request.url!, headers: request.headers, body: JSON.parse(raw) as Record<string, unknown> };
      setTimeout(() => response.writeHead(reply.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply.body)), reply.delayMs ?? 0);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const request: LlmRequest = { purpose: 'moderation', system: 'be brief', user: 'hello', json: true };
const provider = (name: string) => createProvider(loadEnv({ AI_PROVIDER: name, AI_API_KEY: 'secret-key', AI_BASE_URL: baseUrl }))!;
const complete = (name: string, timeoutMs = 2000) => provider(name).complete(request, AbortSignal.timeout(timeoutMs));

describe('AI providers', () => {
  it('is off without a provider or key', () => {
    expect(createProvider(loadEnv({}))).toBeNull();
    expect(createProvider(loadEnv({ AI_PROVIDER: 'groq' }))).toBeNull();
  });

  it.each(['groq', 'openrouter'])('speaks the chat-completions format to %s', async (name) => {
    reply = { status: 200, body: { choices: [{ message: { content: '{"allowed":true}' } }] } };
    expect(await complete(name)).toBe('{"allowed":true}');
    expect(seen.url).toBe('/chat/completions');
    expect(seen.headers.authorization).toBe('Bearer secret-key');
    expect(seen.body).toMatchObject({
      messages: [{ role: 'system', content: 'be brief' }, { role: 'user', content: 'hello' }],
      response_format: { type: 'json_object' },
    });
  });

  it('leaves OpenRouter models room to answer after reasoning', async () => {
    reply = { status: 200, body: { choices: [{ message: { content: 'Four!' } }] } };
    await complete('openrouter');
    expect(seen.body).toMatchObject({ max_tokens: 4000, reasoning: { effort: 'low' } });
    reply = { status: 200, body: { choices: [{ message: { content: null }, finish_reason: 'length' }] } };
    await expect(complete('openrouter')).rejects.toThrow();
  });

  it('gives only free OpenRouter models a free fallback', async () => {
    reply = { status: 200, body: { choices: [{ message: { content: 'Four!' } }] } };
    const ask = (model: string) =>
      createProvider(loadEnv({ AI_PROVIDER: 'openrouter', AI_API_KEY: 'k', AI_BASE_URL: baseUrl, AI_MODEL: model }))!.complete(request, AbortSignal.timeout(2000));
    await ask('some/model:free');
    expect(seen.body).toMatchObject({ models: ['some/model:free', 'openrouter/free'] });
    await ask('some/model');
    expect(seen.body).toMatchObject({ model: 'some/model' });
    expect(seen.body).not.toHaveProperty('models');
  });

  it('speaks generateContent to Gemini and keeps the key out of the URL', async () => {
    reply = { status: 200, body: { candidates: [{ content: { parts: [{ text: 'Four' }, { text: '!' }] } }] } };
    expect(await complete('gemini')).toBe('Four!');
    expect(seen.url).toMatch(/^\/models\/[\w.-]+:generateContent$/);
    expect(seen.headers['x-goog-api-key']).toBe('secret-key');
    expect(seen.body).toMatchObject({ generationConfig: { responseMimeType: 'application/json' } });
  });

  describe('Claude', () => {
    const message = (text: string, stopReason = 'end_turn') => ({
      id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: stopReason, stop_sequence: null,
      content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text }], usage: { input_tokens: 1, output_tokens: 1 },
    });
    const conversation = {
      system: 'be brief',
      messages: [{ role: 'user' as const, content: 'hi' }, { role: 'assistant' as const, content: 'hello' }, { role: 'user' as const, content: 'score?' }],
    };
    const claude = () => createProvider(loadEnv({ AI_PROVIDER: 'claude', AI_API_KEY: 'secret-key', AI_BASE_URL: baseUrl }))!;
    const converse = () => claude().converse!(conversation, AbortSignal.timeout(2000));

    it('holds a conversation with the chosen model', async () => {
      reply = { status: 200, body: message('120/3 after 14') };
      expect(await converse()).toBe('120/3 after 14');
      expect(seen.url).toMatch(/^\/v1\/messages/);
      expect(JSON.stringify(seen.headers)).toContain('secret-key');
      expect(seen.body).toMatchObject({ model: 'claude-opus-5-6', fallbacks: 'default', ...conversation });
    });

    it('gives the short jobs to the cheapest model, which has no fallbacks, and unwraps fenced JSON', async () => {
      reply = { status: 200, body: message('```json\n{"allowed":true}\n```') };
      expect(await claude().complete(request, AbortSignal.timeout(2000))).toBe('{"allowed":true}');
      expect(seen.body).toMatchObject({ model: 'claude-haiku-5-5', messages: [{ role: 'user', content: 'hello' }] });
      expect(seen.body).not.toHaveProperty('fallbacks');
    });

    it.each(['refusal', 'max_tokens'])('rejects a reply that ended with %s', async (stopReason) => {
      reply = { status: 200, body: message('Half', stopReason) };
      await expect(converse()).rejects.toThrow(stopReason);
    });

    it('rejects a bad key', async () => {
      reply = { status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } };
      await expect(converse()).rejects.toThrow('401');
    });
  });

  it('rejects errors, unexpected shapes and slow answers', async () => {
    reply = { status: 429, body: { error: 'quota' } };
    await expect(complete('groq')).rejects.toThrow('HTTP 429');
    reply = { status: 200, body: { unexpected: true } };
    await expect(complete('gemini')).rejects.toThrow();
    reply = { status: 200, body: {}, delayMs: 500 };
    await expect(complete('groq', 50)).rejects.toThrow(/timeout/i);
  });
});
