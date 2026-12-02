import { Router } from 'express';
import { eq } from 'drizzle-orm';
import {
  BRAND,
  changePasswordSchema,
  contactSettingsSchema,
  deleteAccountSchema,
  verificationApplicationSchema,
  updateProfileSchema,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/index.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { parseInput } from '../../lib/validation.js';
import { changePassword } from '../auth/auth.service.js';
import { clearSessionCookie } from '../auth/session.service.js';
import { deleteAccount, exportUserData } from './data-rights.service.js';
import { applyForVerification, getMyVerification } from '../verification/verification.service.js';
import { getContactSettings, saveContactSettings } from '../listings/contact.service.js';
import { toCurrentUser } from './account.serializer.js';

export const accountRouter = Router();
accountRouter.use(requireAuth);

accountRouter.patch('/', async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(updateProfileSchema, req.body);
  await db
    .update(users)
    .set({ fullName: input.fullName, phone: input.phone })
    .where(eq(users.id, user.id));
  res.json({ user: toCurrentUser({ ...user, ...input }) });
});

accountRouter.post('/password', authLimiter, async (req, res) => {
  const input = parseInput(changePasswordSchema, req.body);
  await changePassword(currentUser(req), req.sessionId!, input.currentPassword, input.newPassword);
  res.status(204).end();
});

accountRouter.get('/contact', async (req, res) => {
  res.json({ contact: await getContactSettings(currentUser(req).id) });
});

accountRouter.put('/contact', async (req, res) => {
  const input = parseInput(contactSettingsSchema, req.body);
  res.json({ contact: await saveContactSettings(currentUser(req).id, input) });
});

/** Downloads everything we hold about the signed-in user as a JSON file. */
accountRouter.get('/export', async (req, res) => {
  const data = await exportUserData(currentUser(req));
  const day = new Date().toISOString().slice(0, 10);
  res.attachment(`${BRAND.name.toLowerCase()}-data-${day}.json`);
  res.type('application/json').send(JSON.stringify(data, null, 2));
});

/** Erases the account. Needs the password; signs the user out everywhere. */
accountRouter.post('/delete', authLimiter, async (req, res) => {
  const { password } = parseInput(deleteAccountSchema, req.body);
  await deleteAccount(currentUser(req), password);
  clearSessionCookie(res);
  res.status(204).end();
});

/** Business verification: the current price and this account's latest request. */
accountRouter.get('/verification', async (req, res) => {
  res.json(await getMyVerification(currentUser(req)));
});

accountRouter.post('/verification', requireVerifiedEmail, authLimiter, async (req, res) => {
  const input = parseInput(verificationApplicationSchema, req.body);
  res.status(201).json({ verification: await applyForVerification(currentUser(req), input) });
});
