export const DEMO_MATCH_ID = 'demo';

export const OVERS_PER_INNINGS = 20;
export const BALLS_PER_OVER = 6;
export const BALLS_PER_INNINGS = OVERS_PER_INNINGS * BALLS_PER_OVER;
export const MAX_WICKETS = 10;
export const MAX_OVERS_PER_BOWLER = 4;
export const RECENT_BALLS = 12;

/** Ordered: adjacency between buckets is defined by position in this list. */
export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'] as const;
export const PREDICTION_POINTS = { exact: 10, adjacent: 3, miss: 0 } as const;

export const CHAT_MAX_LENGTH = 280;
export const CHAT_RATE_LIMIT = { max: 5, windowMs: 10_000 } as const;
export const QUESTION_MAX_LENGTH = 300;
/** How much of a conversation goes along with a follow-up question. */
export const ASK_HISTORY = { turns: 3, answerLength: 600 } as const;

export const UNKNOWN_ANSWER = "I don't have enough verified match data to answer that yet.";

/** Application-level WebSocket close codes (4000-4999 is the private-use range). */
export const WS_CLOSE = {
  badRequest: 4400,
  unknownMatch: 4404,
  tooManyConnections: 4429,
  slowConsumer: 4408,
} as const;
