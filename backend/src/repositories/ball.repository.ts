import type { Ball, OverRef } from '@krikbuzz/shared';
import { BallModel, type BallRecord } from '../models/ball.model';
import { isDuplicateKeyError } from '../utils/mongoErrors';

const PUBLIC_FIELDS = { _id: 0 } as const;

const toBall = (record: BallRecord): Ball => ({ ...record, timestamp: record.timestamp.toISOString() });

export const ballRepository = {
  /** Atomically claims `ball.seq`. Returns false when another writer already owns it. */
  async insert(ball: Ball): Promise<boolean> {
    try {
      await BallModel.collection.insertOne({ ...ball, timestamp: new Date(ball.timestamp) });
      return true;
    } catch (error) {
      if (isDuplicateKeyError(error)) return false;
      throw error;
    }
  },

  /** Balls with `after < seq <= upTo`, ascending. */
  async findRange(matchId: string, after: number, upTo = Number.MAX_SAFE_INTEGER, limit = 0): Promise<Ball[]> {
    const records = await BallModel.find({ matchId, seq: { $gt: after, $lte: upTo } }, PUBLIC_FIELDS)
      .sort({ seq: 1 })
      .limit(limit)
      .lean<BallRecord[]>();
    return records.map(toBall);
  },

  async *stream(matchId: string, after: number, limit = 0): AsyncGenerator<Ball> {
    const cursor = BallModel.find({ matchId, seq: { $gt: after } }, PUBLIC_FIELDS)
      .sort({ seq: 1 })
      .limit(limit)
      .lean<BallRecord[]>()
      .cursor({ batchSize: 1000 });
    for await (const record of cursor) yield toBall(record);
  },

  /** Newest first, for commentary paging. */
  async findBefore(matchId: string, before: number, limit: number): Promise<Ball[]> {
    const records = await BallModel.find({ matchId, seq: { $lt: before } }, PUBLIC_FIELDS)
      .sort({ seq: -1 })
      .limit(limit)
      .lean<BallRecord[]>();
    return records.map(toBall);
  },

  async findBySeq(matchId: string, seq: number): Promise<Ball | null> {
    const record = await BallModel.findOne({ matchId, seq }, PUBLIC_FIELDS).lean<BallRecord>();
    return record && toBall(record);
  },

  async findLast(matchId: string): Promise<Ball | null> {
    const record = await BallModel.findOne({ matchId }, PUBLIC_FIELDS).sort({ seq: -1 }).lean<BallRecord>();
    return record && toBall(record);
  },

  async lastSeq(matchId: string): Promise<number> {
    const record = await BallModel.findOne({ matchId }, { _id: 0, seq: 1 }).sort({ seq: -1 }).lean<{ seq: number }>();
    return record?.seq ?? 0;
  },

  async findInnings(matchId: string, fromInnings: number, toInnings: number): Promise<Ball[]> {
    const records = await BallModel.find({ matchId, innings: { $gte: fromInnings, $lte: toInnings } }, PUBLIC_FIELDS)
      .sort({ seq: 1 })
      .lean<BallRecord[]>();
    return records.map(toBall);
  },

  async hasOverStarted(matchId: string, { innings, over }: OverRef): Promise<boolean> {
    return (await BallModel.exists({ matchId, innings, over })) !== null;
  },

  /** Total runs in an over including extras, or null when the over was never bowled. */
  async overRuns(matchId: string, { innings, over }: OverRef): Promise<number | null> {
    const [total] = await BallModel.aggregate<{ runs: number }>([
      { $match: { matchId, innings, over } },
      { $group: { _id: null, runs: { $sum: '$runs' } } },
    ]);
    return total?.runs ?? null;
  },
};
