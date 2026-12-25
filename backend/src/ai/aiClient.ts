import type { Logger } from '../config/logger';
import type { Metrics } from '../config/metrics';
import type { RateLimiter } from '../utils/rateLimiter';
import type { LlmProvider, LlmRequest } from './provider';

const FAILURES_TO_OPEN = 4;
const OPEN_MS = 30_000;
const MINUTE = 60_000;
/** Background work may not use the whole quota, so fans' questions and moderation still get through. */
const BACKGROUND_SHARE = 0.6;

export interface AiClientOptions {
  timeoutMs: number;
  maxRequestsPerMinute: number;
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

  async complete(request: LlmRequest): Promise<string | null> {
    if (!this.provider || Date.now() < this.openUntil) return null;
    if (!(await this.withinBudget(request))) {
      this.metrics.aiRequests.inc({ purpose: request.purpose, outcome: 'over_budget' });
      return null;
    }
    try {
      const text = (await this.provider.complete(request, AbortSignal.timeout(this.options.timeoutMs))).trim();
      if (!text) throw new Error('AI provider returned an empty response');
      this.failures = 0;
      this.metrics.aiRequests.inc({ purpose: request.purpose, outcome: 'success' });
      return text;
    } catch (error) {
      this.recordFailure(request, error);
      return null;
    }
  }

  private async withinBudget({ purpose }: LlmRequest): Promise<boolean> {
    const max = this.options.maxRequestsPerMinute;
    if (purpose === 'commentary' || purpose === 'summary') {
      const background = { max: Math.max(1, Math.floor(max * BACKGROUND_SHARE)), windowMs: MINUTE };
      if (!(await this.limiter.hit('ai', 'background', background)).allowed) return false;
    }
    return (await this.limiter.hit('ai', 'all', { max, windowMs: MINUTE })).allowed;
  }

  private recordFailure({ purpose }: LlmRequest, error: unknown): void {
    this.failures += 1;
    this.metrics.aiRequests.inc({ purpose, outcome: 'failure' });
    this.logger.warn({ err: error, purpose, provider: this.provider?.name }, 'AI request failed; using fallback');
    if (this.failures < FAILURES_TO_OPEN) return;
    this.failures = 0;
    this.openUntil = Date.now() + OPEN_MS;
    this.logger.warn({ pausedForMs: OPEN_MS }, 'AI circuit opened');
  }
}
