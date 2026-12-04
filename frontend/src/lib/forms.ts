import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from './api';

/**
 * Shows server-side validation errors next to the matching form fields.
 * Returns a message for errors that don't belong to a field (or null if all were placed).
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';

  let placed = false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if ((fields as readonly string[]).includes(field) && messages[0]) {
      setError(field as Path<T>, { type: 'server', message: messages[0] });
      placed = true;
    }
  }
  return placed && error.code === 'validation_error' ? null : error.message;
}

/** Only allow redirects to paths on this site (prevents open-redirect attacks via ?next=). */
export function safeRedirect(next: string | null, fallback = '/account'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\'))
    return fallback;
  return next;
}

/** Carries a validated `next` destination over to another auth page (e.g. login -> register). */
export function withNext(path: string, next: string | null): string {
  const target = safeRedirect(next, '');
  return target ? `${path}?next=${encodeURIComponent(target)}` : path;
}
