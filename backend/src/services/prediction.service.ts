import {
  PREDICTION_BUCKETS,
  bucketForRuns,
  compareOvers,
  describeOver,
  nextOpenOver,
  scorePrediction,
  type MatchState,
  type OverRef,
  type Prediction,
  type PredictionInput,
  type PredictionStats,
} from '@krikbuzz/shared';
import { Types } from 'mongoose';
import type { EventBus } from '../events/eventBus';
import { PredictionModel, type PredictionRecord } from '../models/prediction.model';
import { ballRepository } from '../repositories/ball.repository';
import { matchRepository } from '../repositories/match.repository';
import { AppError, errors } from '../utils/errors';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { LeaderboardService } from './leaderboard.service';

const locked = (over: OverRef) => errors.conflict('PREDICTION_LOCKED', `Predictions are locked for ${describeOver(over)}`);

const toPrediction = (record: PredictionRecord): Prediction => ({
  id: record._id.toString(),
  matchId: record.matchId,
  innings: record.innings,
  over: record.over,
  bucket: record.bucket,
  status: record.status,
  points: record.points,
  overRuns: record.overRuns,
  createdAt: record.createdAt.toISOString(),
});

export class PredictionService {
  constructor(
    private readonly bus: EventBus,
    private readonly leaderboard: LeaderboardService,
  ) {}

  async submit(matchId: string, userId: string, { innings, over, bucket }: PredictionInput): Promise<Prediction> {
    const target: OverRef = { innings, over };
    const state = await matchRepository.loadState(matchId);
    if (!state) throw errors.notFound('Match');
    const open = nextOpenOver(state);
    if (compareOvers(target, open) < 0) throw locked(target);
    if (innings > open.innings) {
      throw new AppError(400, 'INVALID_OVER', `Only innings ${open.innings} is open for predictions`);
    }

    let record: PredictionRecord;
    try {
      record = (await PredictionModel.create({ matchId, userId, innings, over, bucket })).toObject();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw errors.conflict('ALREADY_PREDICTED', `You have already predicted ${describeOver(target)}`);
      }
      throw error;
    }

    // The over may have started between the check and the insert. The ball log decides: if its
    // first ball exists now, this prediction cannot be proven to have come first.
    if (await ballRepository.hasOverStarted(matchId, target)) {
      await PredictionModel.deleteOne({ _id: record._id });
      throw locked(target);
    }
    return toPrediction(record);
  }

  /**
   * Settles every open prediction whose over is behind the current position. Driven by what is
   * still open rather than by one event, so a missed or crashed run is picked up by the next.
   */
  async settleDue(matchId: string, state: MatchState): Promise<void> {
    const current = state.innings.at(-1);
    if (!current) return;
    const position: OverRef = current.isComplete
      ? { innings: current.innings + 1, over: 0 }
      : { innings: current.innings, over: current.currentOver.over };

    const open = await PredictionModel.aggregate<{ _id: OverRef }>([
      { $match: { matchId, status: 'open', innings: { $lte: position.innings } } },
      { $group: { _id: { innings: '$innings', over: '$over' } } },
    ]);
    const due = open.map(({ _id }) => _id).filter((over) => compareOvers(over, position) < 0);
    for (const over of due) await this.settleOver(matchId, over);
    if (due.length > 0) await this.leaderboard.invalidate(matchId);
  }

  async settleOver(matchId: string, { innings, over }: OverRef): Promise<void> {
    const runs = await ballRepository.overRuns(matchId, { innings, over });
    // Filtering on `open` makes each document transition once, however often this runs.
    const filter = { matchId, innings, over, status: 'open' as const };
    if (runs === null) {
      // The innings ended before this over: nobody gains or loses.
      await PredictionModel.updateMany(filter, { $set: { status: 'void' } });
      return;
    }
    const actual = bucketForRuns(runs);
    await PredictionModel.bulkWrite(
      PREDICTION_BUCKETS.map((bucket) => ({
        updateMany: {
          filter: { ...filter, bucket },
          update: { $set: { status: 'scored' as const, points: scorePrediction(bucket, actual), overRuns: runs } },
        },
      })),
    );
    await this.bus.publish({ type: 'over_settled', matchId, data: { innings, over, runs, bucket: actual } });
  }

  async listForUser(matchId: string, userId: string, limit: number): Promise<Prediction[]> {
    const records = await PredictionModel.find({ matchId, userId })
      .sort({ innings: -1, over: -1 })
      .limit(limit)
      .lean<PredictionRecord[]>();
    return records.map(toPrediction);
  }

  async statsForUser(matchId: string, userId: string): Promise<PredictionStats> {
    const countIf = (condition: object) => ({ $sum: { $cond: [condition, 1, 0] } });
    const [stats] = await PredictionModel.aggregate<Omit<PredictionStats, 'accuracy'>>([
      { $match: { matchId, userId: new Types.ObjectId(userId), status: { $in: ['open', 'scored'] } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          scored: countIf({ $eq: ['$status', 'scored'] }),
          correct: countIf({ $eq: ['$points', 10] }),
          adjacent: countIf({ $eq: ['$points', 3] }),
          points: { $sum: '$points' },
        },
      },
      { $project: { _id: 0 } },
    ]);
    if (!stats) return { total: 0, scored: 0, correct: 0, adjacent: 0, points: 0, accuracy: 0 };
    return { ...stats, accuracy: stats.scored ? Math.round((stats.correct * 100) / stats.scored) : 0 };
  }
}
