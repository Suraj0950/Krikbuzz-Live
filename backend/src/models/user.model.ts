import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    // Never selected by default, so it cannot leak through an ordinary query.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan', required: true },
  },
  { timestamps: true },
);

// Final arbiter for duplicate signups, including two racing requests.
userSchema.index({ email: 1 }, { unique: true });

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const UserModel = model('User', userSchema);
