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

const client = new OAuth2Client();

/**
 * Checks the credential the "Continue with Google" button gave the browser: signed by Google,
 * meant for our app (GOOGLE_CLIENT_ID), not expired. Anything else is refused.
 */
async function verifyCredential(credential: string): Promise<GoogleProfile> {
  if (!env.GOOGLE_CLIENT_ID) throw badRequest('Google sign-in is not set up.', 'google_off');
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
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

/** For tests: swap how credentials are checked. */
let verify = verifyCredential;
export function setGoogleVerifier(fn: typeof verifyCredential | null) {
  verify = fn ?? verifyCredential;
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
export async function signInWithGoogle(credential: string): Promise<User> {
  const profile = await verify(credential);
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
    return user;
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
  return (await findBy(users.googleSub, profile.sub))!;
}
