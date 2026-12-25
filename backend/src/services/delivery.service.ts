import { applyBall, type Ball, type MatchState, type SimulatedOutcome } from '@krikbuzz/shared';
import type { Logger } from '../config/logger';
import type { Metrics } from '../config/metrics';
import type { EventBus } from '../events/eventBus';
import { ballRepository } from '../repositories/ball.repository';
import { matchRepository } from '../repositories/match.repository';
import { generateBall, type Rng } from '../simulator/generator';
import { errors } from '../utils/errors';

const MAX_COMMIT_ATTEMPTS = 25;
const MAX_BACKOFF_MS = 50;

/** Random and growing, so competing writers spread out instead of colliding again. */
const backOff = (attempt: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, Math.random() * Math.min(MAX_BACKOFF_MS, 4 * (attempt + 1))));

/** Work that follows a delivery. Runs after the broadcast and can never delay or fail it. */
export type DeliveryListener = (ball: Ball, state: MatchState) => Promise<void>;

/**
 * The only write path for deliveries, used by both the simulator and the admin endpoint.
 *
 *   generate -> insert (unique seq = commit) -> broadcast -> snapshot -> follow-up work
 */
export class DeliveryService {
  private readonly cache = new Map<string, MatchState>();
  private readonly listeners: DeliveryListener[] = [];

  constructor(
    private readonly bus: EventBus,
    private readonly metrics: Metrics,
    private readonly logger: Logger,
    private readonly rng: Rng = Math.random,
  ) {}

  onDelivery(listener: DeliveryListener): void {
    this.listeners.push(listener);
  }

  async bowl(matchId: string, outcome: SimulatedOutcome = 'random'): Promise<Ball> {
    for (let attempt = 0; attempt < MAX_COMMIT_ATTEMPTS; attempt += 1) {
      const state = this.cache.get(matchId) ?? (await matchRepository.loadState(matchId));
      if (!state) throw errors.notFound('Match');

      const ball = generateBall(state, this.rng, outcome);
      let committed = false;
      try {
        committed = await ballRepository.insert(ball);
      } finally {
        // On an ambiguous failure (e.g. timeout after the write) the cached state may be stale.
        if (!committed) this.cache.delete(matchId);
      }
      if (!committed) {
        this.metrics.sequenceConflicts.inc();
        await backOff(attempt);
        continue;
      }

      const next = applyBall(state, ball);
      this.cache.set(matchId, next);
      this.metrics.ballsBowled.inc();
      await this.bus.publish({ type: 'ball', matchId, seq: ball.seq, data: ball });
      await matchRepository.saveState(next).catch((error: unknown) => {
        this.logger.warn({ err: error, seq: ball.seq }, 'Snapshot write failed; it will be rebuilt from the ball log');
      });
      this.notify(ball, next);
      return ball;
    }
    throw errors.conflict('SEQUENCE_CONTENTION', 'Another writer is bowling right now, please retry');
  }

  private notify(ball: Ball, state: MatchState): void {
    for (const listener of this.listeners) {
      listener(ball, state).catch((error: unknown) => {
        this.logger.error({ err: error, seq: ball.seq }, 'Post-delivery task failed');
      });
    }
  }
}
