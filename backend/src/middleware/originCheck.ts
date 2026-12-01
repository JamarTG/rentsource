import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { forbidden } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const allowedOrigin = new URL(env.APP_URL).origin;

/**
 * CSRF protection. Cookies are SameSite=Lax, and every state-changing request must also
 * come from our own frontend origin. Browsers always send `Origin` on cross-site POSTs and
 * scripts cannot forge it. Webhooks from payment providers are mounted outside this check.
 */
export function originCheck(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin') ?? originFromReferer(req.get('referer'));
  if (origin !== allowedOrigin) throw forbidden('Request origin not allowed.', 'bad_origin');
  next();
}

function originFromReferer(referer: string | undefined): string | undefined {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}
