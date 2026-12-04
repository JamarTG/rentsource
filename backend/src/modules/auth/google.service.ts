import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env.js';
import { db, isDuplicateKeyError } from '../../db/client.js';
import { users, type User } from '../../db/schema/index.js';
import { HttpError, badRequest, forbidden } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { hashPassword } from './password.js';

/** What we need from Google's signed answer about who the person is. */
export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

/** Both halves of the Google OAuth client are needed; with only one the button stays hidden. */
export function googleSignInEnabled(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

/**
 * Swaps the one-time code from Google's sign-in popup for the person's ID token, then checks
 * it: signed by Google, meant for our app (GOOGLE_CLIENT_ID), not expired. Anything else is
 * refused. "postmessage" is the redirect address Google uses for popup sign-in.
 */
async function verifyCode(code: string): Promise<GoogleProfile> {
  if (!googleSignInEnabled()) throw badRequest('Google sign-in is not set up.', 'google_off');
  try {
    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, 'postmessage');
    const { tokens } = await client.getToken(code);
    if (!tokens.id_token) throw new Error('Google sent no ID token');
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();
    if (!p?.sub || !p.email) throw new Error('Google sent no account id or email');
    return {
      sub: p.sub,
      email: p.email.toLowerCase(),
      emailVerified: p.email_verified === true,
      name: (p.name ?? p.given_name ?? p.email.split('@')[0] ?? 'RentSource member').slice(0, 120),
    };
  } catch (error) {
    logger.warn({ err: error }, 'Google sign-in credential rejected');
    throw new HttpError(401, 'google_invalid', 'Google sign-in failed. Please try again.');
  }
}

/** For tests: swap how codes are checked (the real check needs Google's servers). */
let verify = verifyCode;
export function setGoogleVerifier(fn: typeof verifyCode | null) {
  verify = fn ?? verifyCode;
}

async function findBy(column: typeof users.googleSub | typeof users.email, value: string) {
  const [user] = await db.select().from(users).where(eq(column, value)).limit(1);
  return user;
}

/**
 * Signs someone in with Google, making or linking their account as needed:
 * - already linked: sign in;
 * - an account with the same (Google-confirmed) email: link it, confirm the email, sign in;
 * - no account: create one, already confirmed, with no password until they set one.
 * Using the button counts as agreeing to the terms (the page says so next to it).
 */
export async function signInWithGoogle(code: string): Promise<{ user: User; created: boolean }> {
  const profile = await verify(code);
  // Google only vouches for emails it has confirmed; never link or create on anything less.
  if (!profile.emailVerified) {
    throw forbidden(
      'Your Google account email isn’t confirmed. Confirm it with Google, or sign up with email.',
      'google_email_unverified',
    );
  }

  let user =
    (await findBy(users.googleSub, profile.sub)) ?? (await findBy(users.email, profile.email));

  if (user) {
    if (user.status !== 'active') {
      throw forbidden(
        'This account has been suspended. Please contact support.',
        'account_suspended',
      );
    }
    if (user.googleSub !== profile.sub || !user.emailVerifiedAt) {
      await db
        .update(users)
        .set({ googleSub: profile.sub, emailVerifiedAt: user.emailVerifiedAt ?? new Date() })
        .where(eq(users.id, user.id));
      user = (await findBy(users.googleSub, profile.sub))!;
    }
    return { user, created: false };
  }

  try {
    await db.insert(users).values({
      email: profile.email,
      fullName: profile.name,
      passwordHash: await hashPassword(randomUUID()),
      hasPassword: false,
      googleSub: profile.sub,
      emailVerifiedAt: new Date(),
      termsAcceptedAt: new Date(),
    });
  } catch (error) {
    // Two taps at once: the second finds the account the first made.
    if (!isDuplicateKeyError(error)) throw error;
  }
  return { user: (await findBy(users.googleSub, profile.sub))!, created: true };
}
