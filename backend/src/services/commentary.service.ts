import type { Ball, CommentaryItem, CommentaryLine } from '@krikbuzz/shared';
import type { AiClient } from '../ai/aiClient';
import { deliveryFacts, matchesDelivery, templateCommentary } from '../ai/commentaryTemplates';
import { isGrounded } from '../ai/grounding';
import type { EventBus } from '../events/eventBus';
import { ballRepository } from '../repositories/ball.repository';
import { commentaryRepository } from '../repositories/commentary.repository';

const MAX_LENGTH = 180;
/** Beyond this age the moment has passed; use the instant template so a backlog clears quickly. */
const AI_FRESHNESS_MS = 30_000;
const SWEEP_WINDOW = 300;
const SWEEP_MIN_AGE_MS = 10_000;

const SYSTEM_PROMPT = `You are a cricket commentator. Write exactly one lively sentence (max 25 words) about the single delivery in the JSON.
Use only facts in the JSON. Do not mention shot types, field positions, speeds, crowd, scores, milestones or statistics that are not present.
Never contradict the outcome. No emojis, hashtags, quotes or markdown. Reply with the sentence only.`;

export class CommentaryService {
  constructor(
    private readonly ai: AiClient,
    private readonly bus: EventBus,
  ) {}

  async generate(ball: Ball): Promise<Omit<CommentaryLine, 'seq'>> {
    const isFresh = Date.now() - Date.parse(ball.timestamp) < AI_FRESHNESS_MS;
    const text = isFresh ? await this.generateWithAi(ball) : null;
    return text ? { text, source: 'ai' } : { text: templateCommentary(ball), source: 'template' };
  }

  /** Idempotent, so queue retries and the sweep can overlap safely. */
  async commentate(ball: Ball): Promise<void> {
    if (await commentaryRepository.exists(ball.matchId, ball.seq)) return;
    const line: CommentaryLine = { seq: ball.seq, ...(await this.generate(ball)) };
    if (await commentaryRepository.saveOnce(ball.matchId, line)) {
      await this.bus.publish({ type: 'commentary', matchId: ball.matchId, data: line });
    }
  }

  /** Fills in lines whose job was lost, for example while Redis was unavailable. */
  async sweep(matchId: string): Promise<number> {
    const balls = await ballRepository.findBefore(matchId, Number.MAX_SAFE_INTEGER, SWEEP_WINDOW);
    const lines = await commentaryRepository.findBySeqs(matchId, balls.map((ball) => ball.seq));
    const missing = balls.filter(
      (ball) => !lines.has(ball.seq) && Date.now() - Date.parse(ball.timestamp) > SWEEP_MIN_AGE_MS,
    );
    for (const ball of missing) await this.commentate(ball);
    return missing.length;
  }

  async page(matchId: string, before: number, limit: number): Promise<CommentaryItem[]> {
    const balls = await ballRepository.findBefore(matchId, before, limit);
    const lines = await commentaryRepository.findBySeqs(matchId, balls.map((ball) => ball.seq));
    return balls.map((ball) => ({ ball, commentary: lines.get(ball.seq) ?? null }));
  }

  private async generateWithAi(ball: Ball): Promise<string | null> {
    const { batsman, bowler, runs, batRuns, extras, extraType, isWicket, dismissalType, dismissedPlayer, fielder, isFreeHit } = ball;
    const text = await this.ai.complete({
      purpose: 'commentary',
      system: SYSTEM_PROMPT,
      user: JSON.stringify({ batsman, bowler, runs, batRuns, extras, extraType, isWicket, dismissalType, dismissedPlayer, fielder, isFreeHit }),
    });
    const line = text?.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '');
    if (!line || line.length > MAX_LENGTH) return null;
    return isGrounded(line, deliveryFacts(ball)) && matchesDelivery(ball, line) ? line : null;
  }
}
