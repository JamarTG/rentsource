import { Router } from 'express';
import { eq } from 'drizzle-orm';
import {
  changePasswordSchema,
  contactSettingsSchema,
  updateProfileSchema,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/index.js';
import { currentUser, requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { parseInput } from '../../lib/validation.js';
import { changePassword } from '../auth/auth.service.js';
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
