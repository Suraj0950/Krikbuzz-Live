import { PREDICTION_BUCKETS, type PredictionBucket, type PredictionStatus } from '@krikbuzz/shared';
import { Schema, model, type Types } from 'mongoose';

export interface PredictionRecord {
  _id: Types.ObjectId;
  matchId: string;
  userId: Types.ObjectId;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  points: number;
  overRuns: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const predictionSchema = new Schema<PredictionRecord>(
  {
    matchId: { type: String, ref: 'Match', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: PREDICTION_BUCKETS, required: true },
    status: { type: String, enum: ['open', 'scored', 'void'], default: 'open', required: true },
    points: { type: Number, default: 0, required: true },
    overRuns: { type: Number, default: null },
  },
  { timestamps: true, versionKey: false },
);

// One prediction per user per over, enforced even for simultaneous submissions.
// Its prefix also serves "my predictions, newest over first".
predictionSchema.index({ matchId: 1, userId: 1, innings: -1, over: -1 }, { unique: true });
// Settlement: finds the open predictions of finished overs. Partial, so it stays tiny.
predictionSchema.index({ matchId: 1, innings: 1, over: 1 }, { partialFilterExpression: { status: 'open' } });
// Leaderboard aggregation, covered by the index.
predictionSchema.index({ matchId: 1, status: 1, userId: 1, points: 1 });

export const PredictionModel = model('Prediction', predictionSchema);
