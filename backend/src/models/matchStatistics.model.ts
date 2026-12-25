import type { InningsRecord } from '@krikbuzz/shared';
import { Schema, model } from 'mongoose';

export type MatchStatisticsRecord = Omit<InningsRecord, 'completedAt'> & { completedAt: Date };

const matchStatisticsSchema = new Schema<MatchStatisticsRecord>(
  {
    matchId: { type: String, ref: 'Match', required: true },
    fixture: { type: Number, required: true },
    innings: { type: Number, required: true },
    scorecard: { type: Schema.Types.Mixed, required: true },
    result: { type: Schema.Types.Mixed, default: null },
    summary: { type: Schema.Types.Mixed, default: null },
    completedAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

// One archived scorecard per innings; makes archiving idempotent and serves history newest-first.
matchStatisticsSchema.index({ matchId: 1, innings: -1 }, { unique: true });

export const MatchStatisticsModel = model('MatchStatistics', matchStatisticsSchema);
