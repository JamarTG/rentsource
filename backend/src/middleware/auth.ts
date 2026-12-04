import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { users, type User } from '../db/schema/index.js';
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

/** How often "last active" is saved: often enough for months-scale checks, cheap per request. */
const ACTIVITY_SAVE_MS = 60 * 60 * 1000;

/**
 * Notes that a signed-in person is using the site (at most hourly). Being active keeps their
 * listings fresh and clears any "Still have your items?" reminder.
 */
export async function noteActivity(user: User): Promise<void> {
  if (Date.now() - user.lastActiveAt.getTime() < ACTIVITY_SAVE_MS) return;
  const now = new Date();
  await db
    .update(users)
    .set({ lastActiveAt: now, staleReminderSentAt: null })
    .where(eq(users.id, user.id));
  user.lastActiveAt = now;
  user.staleReminderSentAt = null;
}

/** Attaches `req.user` when a valid session cookie is present. Never rejects. */
export async function loadSession(req: Request, res: Response, next: NextFunction) {
  const session = await resolveSession(req, res);
  if (session) {
    req.user = session.user;
    req.sessionId = session.sessionId;
    await noteActivity(session.user);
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
