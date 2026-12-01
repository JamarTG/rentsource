import type { NextFunction, Request, Response } from 'express';
import type { User } from '../db/schema/index.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { resolveSession } from '../modules/auth/session.service.js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
      sessionId?: string;
    }
  }
}

/** Attaches `req.user` when a valid session cookie is present. Never rejects. */
export async function loadSession(req: Request, res: Response, next: NextFunction) {
  const session = await resolveSession(req, res);
  if (session) {
    req.user = session.user;
    req.sessionId = session.sessionId;
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw unauthorized();
  next();
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw unauthorized();
  if (!req.user.emailVerifiedAt) {
    throw forbidden('Please confirm your email address first.', 'email_not_verified');
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw unauthorized();
  if (req.user.role !== 'admin') throw forbidden();
  next();
}

/** Returns the signed-in user. Use only after `requireAuth`. */
export function currentUser(req: Request): User {
  if (!req.user) throw unauthorized();
  return req.user;
}
