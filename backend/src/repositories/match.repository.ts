import { applyBalls, createMatchState, type MatchState, type MatchSummary } from '@krikbuzz/shared';
import { MatchModel, type MatchRecord } from '../models/match.model';
import { ballRepository } from './ball.repository';

const toSummary = (record: MatchRecord): MatchSummary => ({
  id: record._id,
  name: record.name,
  status: record.status,
  state: record.state,
  updatedAt: record.updatedAt.toISOString(),
});

export const matchRepository = {
  /** Idempotent: safe for every instance to call on boot. */
  async ensure(matchId: string, name: string): Promise<void> {
    await MatchModel.updateOne(
      { _id: matchId },
      { $setOnInsert: { name, status: 'live', lastSeq: 0, state: createMatchState(matchId) } },
      { upsert: true },
    );
  },

  async exists(matchId: string): Promise<boolean> {
    return (await MatchModel.exists({ _id: matchId })) !== null;
  },

  async list(): Promise<MatchSummary[]> {
    return (await MatchModel.find().sort({ createdAt: 1 }).limit(100).lean<MatchRecord[]>()).map(toSummary);
  },

  async find(matchId: string): Promise<MatchSummary | null> {
    const record = await MatchModel.findById(matchId).lean<MatchRecord>();
    return record && toSummary(record);
  },

  /**
   * Latest state = snapshot + any balls committed after it. The ball log is the source of
   * truth, so a crash between "insert ball" and "save snapshot" heals here.
   */
  async loadState(matchId: string): Promise<MatchState | null> {
    const match = await this.find(matchId);
    if (!match) return null;
    return applyBalls(match.state, await ballRepository.findRange(matchId, match.state.lastSeq));
  },

  /** Monotonic: a slow writer can never overwrite a newer snapshot. */
  async saveState(state: MatchState): Promise<void> {
    await MatchModel.updateOne(
      { _id: state.matchId, lastSeq: { $lt: state.lastSeq } },
      { $set: { state, lastSeq: state.lastSeq } },
    );
  },
};
