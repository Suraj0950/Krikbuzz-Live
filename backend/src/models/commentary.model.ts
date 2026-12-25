import type { CommentaryLine } from '@krikbuzz/shared';
import { Schema, model } from 'mongoose';

export type CommentaryRecord = CommentaryLine & { matchId: string };

const commentarySchema = new Schema<CommentaryRecord>(
  {
    matchId: { type: String, ref: 'Match', required: true },
    seq: { type: Number, required: true },
    text: { type: String, required: true },
    source: { type: String, enum: ['ai', 'template'], required: true },
  },
  { timestamps: true, versionKey: false },
);

// Exactly one line per delivery, so a retried or duplicated job is harmless.
commentarySchema.index({ matchId: 1, seq: 1 }, { unique: true });

export const CommentaryModel = model('Commentary', commentarySchema);
