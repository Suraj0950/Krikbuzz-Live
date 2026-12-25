import { Schema, model, type Types } from 'mongoose';

export interface PushSubscriptionRecord {
  userId: Types.ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

const pushSubscriptionSchema = new Schema<PushSubscriptionRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    endpoint: { type: String, required: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true, versionKey: false },
);

// A browser subscription is identified by its endpoint; re-subscribing updates it in place.
pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });

export const PushSubscriptionModel = model('PushSubscription', pushSubscriptionSchema);
