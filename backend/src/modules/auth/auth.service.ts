import { and, eq, gt, isNull } from 'drizzle-orm';
import type { LoginInput, RegisterInput, ResetPasswordInput } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db, isDuplicateKeyError, type DbOrTx } from '../../db/client.js';
import { authTokens, users, type User } from '../../db/schema/index.js';
import { badRequest, conflict, forbidden, unauthorized } from '../../lib/errors.js';
import { generateToken, hashToken } from '../../lib/tokens.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import {
  passwordChangedTemplate,
  resetPasswordTemplate,
  verifyEmailTemplate,
} from '../../lib/email/templates/auth.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password.js';
import { endAllSessions } from './session.service.js';

type TokenType = 'verify_email' | 'reset_password' | 'keep_active';

const TOKEN_TTL_MS: Record<TokenType, number> = {
  verify_email: 48 * 60 * 60 * 1000,
  reset_password: 60 * 60 * 1000,
  // The "Still have it?" email link: one click, no sign-in, so it should keep working a while.
  keep_active: 60 * 24 * 60 * 60 * 1000,
};

/** Creates a fresh single-use token, invalidating any unused ones of the same type. */
export async function issueToken(tx: DbOrTx, userId: number, type: TokenType): Promise<string> {
  const now = new Date();
  await tx
    .update(authTokens)
    .set({ usedAt: now })
    .where(
      and(eq(authTokens.userId, userId), eq(authTokens.type, type), isNull(authTokens.usedAt)),
    );

  const token = generateToken();
  await tx.insert(authTokens).values({
    userId,
    type,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + TOKEN_TTL_MS[type]),
  });
  return token;
}

/** Marks a valid token as used and returns its user id, or null if invalid/expired/used. */
export async function consumeToken(
  tx: DbOrTx,
  token: string,
  type: TokenType,
): Promise<number | null> {
  const [row] = await tx
    .select({ id: authTokens.id, userId: authTokens.userId })
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, hashToken(token)),
        eq(authTokens.type, type),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, new Date()),
      ),
    )
    .limit(1)
    .for('update');
  if (!row) return null;

  await tx.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, row.id));
  return row.userId;
}

async function findUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return user;
}

async function getUser(id: number): Promise<User> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) throw new Error(`User ${id} not found`);
  return user;
}

async function queueVerificationEmail(tx: DbOrTx, user: Pick<User, 'id' | 'email' | 'fullName'>) {
  const token = await issueToken(tx, user.id, 'verify_email');
  const url = `${env.APP_URL}/verify-email?token=${token}`;
  await queueEmail(
    tx,
    user.email,
    'verify_email',
    verifyEmailTemplate({ name: user.fullName, url }),
  );
}

export async function register(input: RegisterInput): Promise<User> {
  if (await findUserByEmail(input.email)) {
    throw conflict(
      'An account with this email already exists. Try logging in instead.',
      'email_taken',
    );
  }
  const passwordHash = await hashPassword(input.password);

  try {
    const userId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          email: input.email,
          fullName: input.fullName,
          passwordHash,
          termsAcceptedAt: new Date(),
        })
        .$returningId();
      if (!created) throw new Error('User insert returned no id');
      await queueVerificationEmail(tx, {
        id: created.id,
        email: input.email,
        fullName: input.fullName,
      });
      return created.id;
    });
    kickOutbox();
    return getUser(userId);
  } catch (error) {
    // Two simultaneous sign-ups with the same email: the unique index catches the second.
    if (isDuplicateKeyError(error)) {
      throw conflict(
        'An account with this email already exists. Try logging in instead.',
        'email_taken',
      );
    }
    throw error;
  }
}

export async function authenticate(input: LoginInput): Promise<User> {
  const user = await findUserByEmail(input.email);
  if (!user) {
    await burnPasswordCheck(input.password);
    throw unauthorized('Incorrect email or password.');
  }
  if (!(await verifyPassword(user.passwordHash, input.password))) {
    throw unauthorized('Incorrect email or password.');
  }
  if (user.status !== 'active') {
    throw forbidden(
      'This account has been suspended. Please contact support.',
      'account_suspended',
    );
  }
  return user;
}

export async function resendVerification(user: User): Promise<void> {
  if (user.emailVerifiedAt)
    throw badRequest('Your email is already confirmed.', 'already_verified');
  await db.transaction((tx) => queueVerificationEmail(tx, user));
  kickOutbox();
}

/**
 * The "Yes, keep them up" link in the "Still have your items?" email: counts as being active,
 * so the owner's listings stay fresh. No sign-in needed; the link works once.
 */
export async function keepListingsUp(token: string): Promise<void> {
  const ok = await db.transaction(async (tx) => {
    const userId = await consumeToken(tx, token, 'keep_active');
    if (!userId) return false;
    await tx
      .update(users)
      .set({ lastActiveAt: new Date(), staleReminderSentAt: null })
      .where(eq(users.id, userId));
    return true;
  });
  if (!ok) throw badRequest('This link has already been used or has expired.', 'invalid_token');
}

export async function verifyEmail(token: string): Promise<void> {
  const ok = await db.transaction(async (tx) => {
    const userId = await consumeToken(tx, token, 'verify_email');
    if (!userId) return false;
    await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
    return true;
  });
  if (!ok) throw badRequest('This confirmation link is invalid or has expired.', 'invalid_token');
}

/** Always succeeds from the caller's point of view, so it can't reveal which emails exist. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await findUserByEmail(email);
  if (!user || user.status !== 'active') return;

  await db.transaction(async (tx) => {
    const token = await issueToken(tx, user.id, 'reset_password');
    const url = `${env.APP_URL}/reset-password?token=${token}`;
    await queueEmail(
      tx,
      user.email,
      'reset_password',
      resetPasswordTemplate({ name: user.fullName, url }),
    );
  });
  kickOutbox();
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const passwordHash = await hashPassword(input.password);
  const user = await db.transaction(async (tx) => {
    const userId = await consumeToken(tx, input.token, 'reset_password');
    if (!userId) return null;
    // Following the emailed link proves ownership of the address, so mark it verified.
    await tx
      .update(users)
      .set({ passwordHash, hasPassword: true, emailVerifiedAt: new Date() })
      .where(eq(users.id, userId));
    await endAllSessions(tx, userId);
    const [updated] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    if (updated) await queuePasswordChangedEmail(tx, updated);
    return updated;
  });
  if (!user) throw badRequest('This reset link is invalid or has expired.', 'invalid_token');
  kickOutbox();
}

export async function changePassword(
  user: User,
  currentSessionId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    throw badRequest('Your current password is incorrect.', 'wrong_password');
  }
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
    await endAllSessions(tx, user.id, currentSessionId);
    await queuePasswordChangedEmail(tx, user);
  });
  kickOutbox();
}

async function queuePasswordChangedEmail(tx: DbOrTx, user: Pick<User, 'email' | 'fullName'>) {
  await queueEmail(
    tx,
    user.email,
    'password_changed',
    passwordChangedTemplate({ name: user.fullName, supportUrl: `${env.APP_URL}/forgot-password` }),
  );
}
