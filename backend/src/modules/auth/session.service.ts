import { and, eq, gt, lt, ne } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { db, type DbOrTx } from '../../db/client.js';
import { sessions, users, type User } from '../../db/schema/index.js';
import { isProduction } from '../../config/env.js';
import { generateToken, hashToken } from '../../lib/tokens.js';

export const SESSION_COOKIE = isProduction ? '__Host-rs_session' : 'rs_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
/** Sliding expiry: extend the session when less than this much time is left. */
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000;

function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  });
}

/** Creates a session for `userId` and sets the cookie. */
export async function startSession(req: Request, res: Response, userId: number): Promise<void> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    id: hashToken(token),
    userId,
    expiresAt,
    ipAddress: req.ip?.slice(0, 45) ?? null,
    userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
  });
  setSessionCookie(res, token, expiresAt);
}

/** Looks up the session behind the request cookie. Returns null if missing, expired, or suspended. */
export async function resolveSession(
  req: Request,
  res: Response,
): Promise<{ sessionId: string; user: User } | null> {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || token.length !== 43) return null;

  const sessionId = hashToken(token);
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (!row || row.user.status !== 'active') {
    clearSessionCookie(res);
    return null;
  }

  if (row.session.expiresAt.getTime() - Date.now() < SESSION_RENEW_THRESHOLD_MS) {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, sessionId));
    setSessionCookie(res, token, expiresAt);
  }

  return { sessionId, user: row.user };
}

export async function endSession(sessionId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

/** Signs a user out everywhere, optionally keeping the current session. */
export async function endAllSessions(dbOrTx: DbOrTx, userId: number, exceptSessionId?: string) {
  await dbOrTx
    .delete(sessions)
    .where(
      exceptSessionId
        ? and(eq(sessions.userId, userId), ne(sessions.id, exceptSessionId))
        : eq(sessions.userId, userId),
    );
}

export async function deleteExpiredSessions(): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}
