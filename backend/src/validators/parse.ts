import type { z } from 'zod';
import { errors } from '../utils/errors';

export function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw errors.validation(result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })));
}
