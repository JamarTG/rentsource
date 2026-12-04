import { Router } from 'express';
import {
  forgotPasswordSchema,
  googleSignInSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@rentsource/shared';
import { currentUser, requireAuth } from '../../middleware/auth.js';
import { authLimiter, emailLimiter } from '../../middleware/rateLimit.js';
import { parseInput } from '../../lib/validation.js';
import { toCurrentUser } from '../account/account.serializer.js';
import * as auth from './auth.service.js';
import { googleSignInEnabled, signInWithGoogle } from './google.service.js';
import { env } from '../../config/env.js';
import { clearSessionCookie, endSession, startSession } from './session.service.js';

export const authRouter = Router();

/** Returns the signed-in user, or `null`. Returns 200 either way so the app can check cheaply. */
authRouter.get('/me', (req, res) => {
  res.json({ user: req.user ? toCurrentUser(req.user) : null });
});

authRouter.post('/register', authLimiter, async (req, res) => {
  const input = parseInput(registerSchema, req.body);
  const user = await auth.register(input);
  await startSession(req, res, user.id);
  res.status(201).json({ user: toCurrentUser(user) });
});

authRouter.post('/login', authLimiter, async (req, res) => {
  const input = parseInput(loginSchema, req.body);
  const user = await auth.authenticate(input);
  if (req.sessionId) await endSession(req.sessionId); // don't keep an old session alive
  await startSession(req, res, user.id);
  res.json({ user: toCurrentUser(user) });
});

/** What the sign-in pages need to know: whether "Continue with Google" is switched on. */
authRouter.get('/config', (_req, res) => {
  res.json({ googleClientId: googleSignInEnabled() ? env.GOOGLE_CLIENT_ID : null });
});

/** "Continue with Google": signs in, links, or creates the account (see google.service). */
authRouter.post('/google', authLimiter, async (req, res) => {
  const { code } = parseInput(googleSignInSchema, req.body);
  const { user, created } = await signInWithGoogle(code);
  if (req.sessionId) await endSession(req.sessionId);
  await startSession(req, res, user.id);
  // New accounts go to the welcome screen; returning people straight back to the site.
  res.json({ user: toCurrentUser(user), isNew: created });
});

authRouter.post('/logout', async (req, res) => {
  if (req.sessionId) await endSession(req.sessionId);
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.post('/verify-email', async (req, res) => {
  const { token } = parseInput(verifyEmailSchema, req.body);
  await auth.verifyEmail(token);
  res.status(204).end();
});

/** One click from the "Still have your items?" email (no sign-in). */
authRouter.post('/keep-listings-up', authLimiter, async (req, res) => {
  const { token } = parseInput(verifyEmailSchema, req.body);
  await auth.keepListingsUp(token);
  res.status(204).end();
});

authRouter.post('/resend-verification', requireAuth, emailLimiter, async (req, res) => {
  await auth.resendVerification(currentUser(req));
  res.status(204).end();
});

authRouter.post('/forgot-password', emailLimiter, async (req, res) => {
  const { email } = parseInput(forgotPasswordSchema, req.body);
  await auth.requestPasswordReset(email);
  res.status(204).end();
});

authRouter.post('/reset-password', authLimiter, async (req, res) => {
  const input = parseInput(resetPasswordSchema, req.body);
  await auth.resetPassword(input);
  clearSessionCookie(res);
  res.status(204).end();
});
