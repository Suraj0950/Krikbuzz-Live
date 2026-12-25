import { CHAT_RATE_LIMIT, type ChatMessage } from '@krikbuzz/shared';
import type { EventBus } from '../events/eventBus';
import { ChatMessageModel, type ChatMessageRecord } from '../models/chatMessage.model';
import { AppError, errors } from '../utils/errors';
import type { RateLimiter } from '../utils/rateLimiter';
import type { AuthUser } from './auth.service';
import type { ModerationService } from './moderation.service';

const toMessage = (record: ChatMessageRecord): ChatMessage => ({
  id: record._id.toString(),
  matchId: record.matchId,
  userId: record.userId.toString(),
  username: record.username,
  role: record.role,
  text: record.text,
  createdAt: record.createdAt.toISOString(),
});

/** Removes markup and invisible/control characters. Clients still escape on render. */
export function sanitise(text: string): string {
  return text
    .replace(/<\/?[a-z!][^>]*>/gi, '')
    .replace(/[\p{Cc}\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class ChatService {
  constructor(
    private readonly limiter: RateLimiter,
    private readonly moderation: ModerationService,
    private readonly bus: EventBus,
  ) {}

  async post(matchId: string, user: AuthUser, rawText: string): Promise<ChatMessage> {
    const limit = await this.limiter.hit('chat', user.id, CHAT_RATE_LIMIT);
    if (!limit.allowed) throw errors.rateLimited(limit.retryAfterMs, 'You are sending messages too quickly');

    const text = sanitise(rawText);
    if (!text) throw errors.validation([{ path: 'text', message: 'Message has no visible content' }]);

    const review = await this.moderation.review(text);
    if (!review.allowed) {
      throw new AppError(422, 'MESSAGE_BLOCKED', 'Your message was blocked because it breaks the fan chat rules', {
        category: review.category,
      });
    }

    const record = await ChatMessageModel.create({ matchId, userId: user.id, username: user.name, role: user.role, text });
    const message = toMessage(record.toObject());
    await this.bus.publish({ type: 'chat', matchId, data: message });
    return message;
  }

  /** One page in chronological order, ending just before the `before` message id. */
  async history(matchId: string, limit: number, before?: string): Promise<ChatMessage[]> {
    const records = await ChatMessageModel.find({ matchId, ...(before && { _id: { $lt: before } }) })
      .sort({ _id: -1 })
      .limit(limit)
      .lean<ChatMessageRecord[]>();
    return records.reverse().map(toMessage);
  }
}
