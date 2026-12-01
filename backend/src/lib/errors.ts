/**
 * Errors thrown on purpose by application code. The error handler turns them into
 * `{ error: { code, message, fieldErrors? } }` responses. Anything else becomes a 500.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (message: string, code = 'bad_request') =>
  new HttpError(400, code, message);

export const validationError = (
  fieldErrors: Record<string, string[]>,
  message = 'Please check the highlighted fields.',
) => new HttpError(400, 'validation_error', message, fieldErrors);

export const unauthorized = (message = 'Please sign in to continue.') =>
  new HttpError(401, 'unauthorized', message);

export const forbidden = (message = 'You do not have permission to do that.', code = 'forbidden') =>
  new HttpError(403, code, message);

export const notFound = (message = 'Not found.') => new HttpError(404, 'not_found', message);

export const conflict = (message: string, code = 'conflict') => new HttpError(409, code, message);
