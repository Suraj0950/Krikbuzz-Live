import { PREDICTION_POINTS, type LeaderboardEntry } from '@krikbuzz/shared';
import type { Redis } from 'ioredis';
import type { PipelineStage } from 'mongoose';
import { PredictionModel } from '../models/prediction.model';

const CACHE_SECONDS = 5;
export const LEADERBOARD_SIZE = 50;

type Row = Omit<LeaderboardEntry, 'rank'>;

const totalsByUser = (matchId: string): PipelineStage[] => [
  { $match: { matchId, status: { $in: ['open', 'scored'] } } },
  {
    $group: {
      _id: '$userId',
      totalPoints: { $sum: '$points' },
      correctPredictions: { $sum: { $cond: [{ $eq: ['$points', PREDICTION_POINTS.exact] }, 1, 0] } },
      totalPredictions: { $sum: 1 },
    },
  },
];

/**
 * Points are always derived from settled predictions and never kept in a separate counter, so
 * the leaderboard cannot drift from, or double-count, the predictions themselves.
 */
export class LeaderboardService {
  constructor(
    private readonly redis: Redis,
    private readonly prefix: string,
  ) {}

  async top(matchId: string): Promise<LeaderboardEntry[]> {
    const key = this.key(matchId);
    const cached = await this.redis.get(key).catch(() => null);
    if (cached) return JSON.parse(cached) as LeaderboardEntry[];
    const entries = await this.compute(matchId);
    await this.redis.set(key, JSON.stringify(entries), 'EX', CACHE_SECONDS).catch(() => undefined);
    return entries;
  }

  async positionOf(matchId: string, userId: string, top: LeaderboardEntry[], username: string): Promise<LeaderboardEntry | null> {
    const listed = top.find((entry) => entry.userId === userId);
    if (listed) return listed;
    const [totals] = await PredictionModel.aggregate<{ all: ({ _id: unknown } & Omit<Row, 'userId' | 'username'>)[] }>([
      ...totalsByUser(matchId),
      { $group: { _id: null, all: { $push: '$$ROOT' } } },
    ]);
    const mine = totals?.all.find((row) => String(row._id) === userId);
    if (!totals || !mine) return null;
    const ahead = totals.all.filter(
      (row) =>
        row.totalPoints > mine.totalPoints ||
        (row.totalPoints === mine.totalPoints && row.correctPredictions > mine.correctPredictions),
    ).length;
    const { totalPoints, correctPredictions, totalPredictions } = mine;
    return { rank: ahead + 1, userId, username, totalPoints, correctPredictions, totalPredictions };
  }

  async invalidate(matchId: string): Promise<void> {
    await this.redis.del(this.key(matchId)).catch(() => undefined);
  }

  private async compute(matchId: string): Promise<LeaderboardEntry[]> {
    const rows = await PredictionModel.aggregate<Row>([
      ...totalsByUser(matchId),
      { $sort: { totalPoints: -1, correctPredictions: -1, totalPredictions: 1, _id: 1 } },
      { $limit: LEADERBOARD_SIZE },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user', pipeline: [{ $project: { name: 1 } }] } },
      {
        $project: {
          _id: 0,
          userId: { $toString: '$_id' },
          username: { $ifNull: [{ $first: '$user.name' }, 'Former fan'] },
          totalPoints: 1,
          correctPredictions: 1,
          totalPredictions: 1,
        },
      },
    ]);
    // Equal points and equal correct predictions share a rank (1, 2, 2, 4).
    const entries: LeaderboardEntry[] = [];
    rows.forEach((row, index) => {
      const previous = entries[index - 1];
      const isTie = previous?.totalPoints === row.totalPoints && previous.correctPredictions === row.correctPredictions;
      entries.push({ rank: isTie ? previous.rank : index + 1, ...row });
    });
    return entries;
  }

  private key(matchId: string): string {
    return `${this.prefix}:leaderboard:${matchId}`;
  }
}
