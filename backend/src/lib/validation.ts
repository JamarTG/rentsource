import { z } from 'zod';
import { notFound, validationError } from './errors.js';

/** Parses untrusted input with a zod schema, throwing a 400 with per-field messages on failure. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;

  const { fieldErrors, formErrors } = z.flattenError(result.error);
  const errors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (Array.isArray(messages) && messages.length) errors[field] = messages;
  }
  throw validationError(errors, formErrors[0]);
}

const positiveId = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);

/** Parses a numeric route parameter, e.g. `routeId(req.params.id)`. Invalid ids are a 404. */
export function routeId(value: unknown): number {
  const result = positiveId.safeParse(value);
  if (!result.success) throw notFound();
  return result.data;
}

const slug = z.string().regex(/^[a-z0-9-]{1,160}$/);

/** Parses a slug route parameter. Anything that couldn't be a slug is a 404. */
export function routeSlug(value: unknown): string {
  const result = slug.safeParse(value);
  if (!result.success) throw notFound();
  return result.data;
}
