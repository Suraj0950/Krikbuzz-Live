import type { Ball } from '@krikbuzz/shared';
import { Schema, model } from 'mongoose';

export type BallRecord = Omit<Ball, 'timestamp'> & { timestamp: Date };

const required = { required: true } as const;
const nullableText = { type: String, default: null };

const ballSchema = new Schema<BallRecord>(
  {
    matchId: { type: String, ref: 'Match', ...required },
    seq: { type: Number, min: 1, ...required },
    innings: { type: Number, ...required },
    fixture: { type: Number, ...required },
    over: { type: Number, ...required },
    ball: { type: Number, ...required },
    runs: { type: Number, ...required },
    batRuns: { type: Number, ...required },
    extras: { type: Number, ...required },
    extraType: nullableText,
    isLegal: { type: Boolean, ...required },
    isFreeHit: { type: Boolean, ...required },
    isWicket: { type: Boolean, ...required },
    dismissalType: nullableText,
    dismissedPlayer: nullableText,
    fielder: nullableText,
    batsman: { type: String, ...required },
    nonStriker: { type: String, ...required },
    bowler: { type: String, ...required },
    battingTeam: { type: String, ...required },
    bowlingTeam: { type: String, ...required },
    timestamp: { type: Date, ...required },
  },
  { versionKey: false },
);

// The commit point for a delivery: two writers can never both own a sequence number.
// Also serves the replay query (matchId = ?, seq > ?) in order without a sort stage.
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
// Rebuilds one innings and totals one over for prediction settlement.
ballSchema.index({ matchId: 1, innings: 1, over: 1, seq: 1 });

export const BallModel = model('Ball', ballSchema);
