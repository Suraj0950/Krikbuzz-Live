import { z } from 'zod';
import { ASK_HISTORY, CHAT_MAX_LENGTH, OVERS_PER_INNINGS, PREDICTION_BUCKETS, QUESTION_MAX_LENGTH } from '../constants/index';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));

export const signupSchema = z.object({
  email,
  // bcrypt only considers the first 72 bytes, so longer passwords are rejected rather than truncated.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'Password is too long'),
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(40, 'Name must be at most 40 characters')
    .regex(/^[\p{L}\p{M}\p{N} .'_-]+$/u, 'Name contains unsupported characters'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(200),
});

export const predictionSchema = z.object({
  innings: z.number().int().min(1),
  over: z.number().int().min(0).max(OVERS_PER_INNINGS - 1),
  bucket: z.enum(PREDICTION_BUCKETS),
});

export const chatSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(CHAT_MAX_LENGTH, `Message must be at most ${CHAT_MAX_LENGTH} characters`),
});

export const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Ask a question about the match')
    .max(QUESTION_MAX_LENGTH, `Question must be at most ${QUESTION_MAX_LENGTH} characters`),
});

export const askChatSchema = askSchema.extend({
  /** Earlier turns, oldest first, so that follow-up questions make sense. */
  history: z
    .array(z.object({ question: z.string().min(1).max(QUESTION_MAX_LENGTH), answer: z.string().min(1).max(ASK_HISTORY.answerLength) }))
    .max(ASK_HISTORY.turns)
    .default([]),
});

export const SIMULATED_OUTCOMES = ['random', 'dot', 'single', 'four', 'six', 'wicket', 'wide', 'noball'] as const;

export const simulateSchema = z
  .object({
    count: z.number().int().min(1).max(60).default(1),
    outcome: z.enum(SIMULATED_OUTCOMES).default('random'),
  })
  .prefault({});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PredictionInput = z.infer<typeof predictionSchema>;
export type ChatInput = z.infer<typeof chatSchema>;
export type AskInput = z.infer<typeof askSchema>;
export type AskChatInput = z.infer<typeof askChatSchema>;
export type SimulateInput = z.infer<typeof simulateSchema>;
export type SimulatedOutcome = (typeof SIMULATED_OUTCOMES)[number];
