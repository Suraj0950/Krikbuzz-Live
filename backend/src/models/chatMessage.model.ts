import type { Role } from '@krikbuzz/shared';
import { Schema, model, type Types } from 'mongoose';

export interface ChatMessageRecord {
  _id: Types.ObjectId;
  matchId: string;
  userId: Types.ObjectId;
  /** Denormalised so reading a page of chat never needs a user lookup per message. */
  username: string;
  role: Role;
  text: string;
  createdAt: Date;
}

const chatMessageSchema = new Schema<ChatMessageRecord>(
  {
    matchId: { type: String, ref: 'Match', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], required: true },
    text: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

// Newest-first pages of one room; ObjectId order doubles as the cursor.
chatMessageSchema.index({ matchId: 1, _id: -1 });

export const ChatMessageModel = model('ChatMessage', chatMessageSchema);
