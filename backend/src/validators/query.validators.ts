import { z } from 'zod';

const matchId = z.string().regex(/^[a-z0-9-]{1,40}$/i);
const wholeNumber = z.string().regex(/^\d{1,15}$/).transform(Number);
const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
const pageSize = (fallback: number, max: number) => wholeNumber.pipe(z.number().min(1).max(max)).default(fallback);

export const wsQuerySchema = z.object({ matchId, since: wholeNumber.optional() });
export const ballsQuerySchema = z.object({ since: wholeNumber.default(0), limit: wholeNumber.pipe(z.number().min(1)).optional() });
export const commentaryQuerySchema = z.object({ before: wholeNumber.default(Number.MAX_SAFE_INTEGER), limit: pageSize(30, 100) });
export const chatQuerySchema = z.object({ before: objectId.optional(), limit: pageSize(50, 100) });
export const historyQuerySchema = z.object({ before: wholeNumber.default(Number.MAX_SAFE_INTEGER / 4), limit: pageSize(10, 50) });
export const predictionsQuerySchema = z.object({ limit: pageSize(30, 100) });
export const fixtureParamSchema = z.object({ fixture: wholeNumber.pipe(z.number().min(1)) });
