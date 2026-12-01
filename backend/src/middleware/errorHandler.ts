import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { MAX_PHOTO_BYTES } from '@rentsource/shared';
import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: 'not_found', message: 'Not found.' } });
}

// Express recognises error handlers by their four parameters.
export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors },
    });
    return;
  }

  if (error instanceof MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      error: {
        code: tooLarge ? 'photo_too_large' : 'invalid_upload',
        message: tooLarge
          ? `Photos must be ${MAX_PHOTO_BYTES / 1024 / 1024} MB or smaller.`
          : 'Upload one photo at a time using the "photo" field.',
      },
    });
    return;
  }

  // Errors raised by body-parser (malformed JSON, payload too large).
  const bodyError = error as { type?: string; status?: number };
  if (bodyError?.type === 'entity.parse.failed') {
    res
      .status(400)
      .json({ error: { code: 'invalid_json', message: 'Request body is not valid JSON.' } });
    return;
  }
  if (bodyError?.type === 'entity.too.large') {
    res
      .status(413)
      .json({ error: { code: 'payload_too_large', message: 'Request body is too large.' } });
    return;
  }

  logger.error({ err: error, method: req.method, url: req.originalUrl }, 'Unhandled error');
  res.status(500).json({
    error: { code: 'internal_error', message: 'Something went wrong. Please try again.' },
  });
}
