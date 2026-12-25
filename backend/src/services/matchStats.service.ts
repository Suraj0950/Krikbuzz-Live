import { rebuildFixture, type MatchState } from '@krikbuzz/shared';
import { ballRepository } from '../repositories/ball.repository';

/** Verified statistics for the current fixture, recomputed from the stored deliveries. */
export class MatchStatsService {
  private readonly cache = new Map<string, MatchState>();

  async current(matchId: string): Promise<MatchState> {
    const last = await ballRepository.findLast(matchId);
    if (!last) return rebuildFixture(matchId, []);
    const cached = this.cache.get(matchId);
    if (cached?.lastSeq === last.seq) return cached;
    const balls = await ballRepository.findInnings(matchId, last.fixture * 2 - 1, last.fixture * 2);
    const state = rebuildFixture(matchId, balls);
    this.cache.set(matchId, state);
    return state;
  }
}
