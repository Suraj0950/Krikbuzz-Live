import type { MatchState } from '@krikbuzz/shared';
import { Schema, model } from 'mongoose';

export interface MatchRecord {
  _id: string;
  name: string;
  status: 'live' | 'completed';
  /** Mirrors state.lastSeq; the guard for monotonic snapshot writes. */
  lastSeq: number;
  /** Materialised projection of the ball log. Rebuildable from `balls` at any time. */
  state: MatchState;
  createdAt: Date;
  updatedAt: Date;
}

const matchSchema = new Schema<MatchRecord>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    status: { type: String, enum: ['live', 'completed'], default: 'live', required: true },
    lastSeq: { type: Number, default: 0, required: true },
    state: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, minimize: false },
);

export const MatchModel = model('Match', matchSchema);
