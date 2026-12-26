import type { Logger } from '../config/logger';
import type { Metrics } from '../config/metrics';
import type { RateLimiter } from '../utils/rateLimiter';
import type { AiPurpose, LlmConversation, LlmProvider, LlmRequest } from './provider';

const FAILURES_TO_OPEN = 4;
const OPEN_MS = 30_000;
const MINUTE = 60_000;
/** Background work may not use the whole quota, so fans' questions and moderation still get through. The match bowls 24 balls a minute. */
const BACKGROUND_SHARE = 0.8;
const QUESTION_PURPOSES: readonly AiPurpose[] = ['answer', 'classification'];
/** The fan can see Krik AI thinking, so an answer may take longer than background work. */
const CONVERSATION_TIMEOUT_MS = 45_000;

export interface AiClientOptions {
  timeoutMs: number;
  maxRequestsPerMinute: number;
  /** Spends AI on fans' questions alone, never on commentary, summaries or moderation. */
  questionsOnly?: boolean;
}

/**
 * The single gateway to any LLM. Returns null whenever AI is unavailable for any reason
 * (disabled, over budget, failing, slow), which forces every caller to have a fallback.
 */
export class AiClient {
  private failures = 0;
  private openUntil = 0;

  constructor(
    private readonly provider: LlmProvider | null,
    private readonly limiter: RateLimiter,
    private readonly metrics: Metrics,
    private readonly logger: Logger,
    private readonly options: AiClientOptions,
  ) {}

  get isEnabled(): boolean {
    return this.provider !== null;
  }

  complete(request: LlmRequest): Promise<string | null> {
    return this.run(request.purpose, (provider) => provider.complete(request, AbortSignal.timeout(this.options.timeoutMs)));
  }

  /** A reply to a conversation with a fan, who may leave (`left`) before it is ready. */
  converse(conversation: LlmConversation, left: AbortSignal): Promise<string | null> {
    return this.run('answer', (provider) => {
      const signal = AbortSignal.any([left, AbortSignal.timeout(CONVERSATION_TIMEOUT_MS)]);
      if (provider.converse) return provider.converse(conversation, signal);
      const transcript = conversation.messages.map(({ role, content }) => `${role === 'user' ? 'Fan' : 'Krik AI'}: ${content}`).join('\n\n');
      return provider.complete({ purpose: 'answer', system: conversation.system, user: transcript }, signal);
    }, left);
  }

  private async run(purpose: AiPurpose, request: (provider: LlmProvider) => Promise<string>, left?: AbortSignal): Promise<string | null> {
    if (!this.provider || !(await this.isAvailable(purpose))) return null;
    try {
      const text = (await request(this.provider)).trim();
      if (!text) throw new Error('AI provider returned an empty response');
      this.failures = 0;
      this.metrics.aiRequests.inc({ purpose, outcome: 'success' });
      return text;
    } catch (error) {
      // When the fan has left, nothing is wrong with the provider.
      if (!left?.aborted) this.recordFailure(purpose, error);
      return null;
    }
  }

  private async isAvailable(purpose: AiPurpose): Promise<boolean> {
    if (Date.now() < this.openUntil) return false;
    if (this.options.questionsOnly && !QUESTION_PURPOSES.includes(purpose)) return false;
    if (await this.withinBudget(purpose)) return true;
    this.metrics.aiRequests.inc({ purpose, outcome: 'over_budget' });
    return false;
  }

  private async withinBudget(purpose: AiPurpose): Promise<boolean> {
    const max = this.options.maxRequestsPerMinute;
    if (purpose === 'commentary' || purpose === 'summary') {
      const background = { max: Math.max(1, Math.floor(max * BACKGROUND_SHARE)), windowMs: MINUTE };
      if (!(await this.limiter.hit('ai', 'background', background)).allowed) return false;
    }
    return (await this.limiter.hit('ai', 'all', { max, windowMs: MINUTE })).allowed;
  }

  private recordFailure(purpose: AiPurpose, error: unknown): void {
    this.failures += 1;
    this.metrics.aiRequests.inc({ purpose, outcome: 'failure' });
    this.logger.warn({ err: error, purpose, provider: this.provider?.name }, 'AI request failed; using fallback');
    if (this.failures < FAILURES_TO_OPEN) return;
    this.failures = 0;
    this.openUntil = Date.now() + OPEN_MS;
    this.logger.warn({ pausedForMs: OPEN_MS }, 'AI circuit opened');
  }
}
