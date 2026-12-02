import { Router } from 'express';
import { z } from 'zod';
import { messageInputSchema, WANTED_SORTS, wantedInputSchema } from '@rentsource/shared';
import { parseInput, routeId } from '../../lib/validation.js';
import {
  currentUser,
  requireAdmin,
  requireAuth,
  requireVerifiedEmail,
} from '../../middleware/auth.js';
import { messageLimiter, wantedLimiter } from '../../middleware/rateLimit.js';
import { conversationForWanted, startWantedReply } from '../messages/messages.service.js';
import * as wanted from './wanted.service.js';

export const wantedRouter = Router();

const slug = z.string().regex(/^[a-z0-9-]{1,100}$/);
const listQuery = z.object({
  category: slug.optional(),
  parish: slug.optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(WANTED_SORTS).optional(),
  soon: z.enum(['1']).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

wantedRouter.get('/wanted', async (req, res) => {
  res.json(await wanted.listWanted(parseInput(listQuery, req.query), req.user ?? null));
});

wantedRouter.get('/wanted/:id', async (req, res) => {
  res.json({ post: await wanted.getWanted(routeId(req.params.id), req.user ?? null) });
});

wantedRouter.get('/wanted/:id/conversation', requireAuth, async (req, res) => {
  res.json({ id: await conversationForWanted(currentUser(req), routeId(req.params.id)) });
});

wantedRouter.post(
  '/wanted/:id/conversations',
  requireAuth,
  requireVerifiedEmail,
  messageLimiter,
  async (req, res) => {
    const { body } = parseInput(messageInputSchema, req.body);
    const id = await startWantedReply(currentUser(req), routeId(req.params.id), body);
    res.status(201).json({ id });
  },
);

wantedRouter.get('/my/wanted', requireAuth, async (req, res) => {
  res.json({ items: await wanted.listMyWanted(currentUser(req)) });
});

wantedRouter.post(
  '/my/wanted',
  requireAuth,
  requireVerifiedEmail,
  wantedLimiter,
  async (req, res) => {
    const data = parseInput(wantedInputSchema, req.body);
    res.status(201).json({ post: await wanted.createWanted(currentUser(req), data) });
  },
);

wantedRouter.post('/my/wanted/:id/close', requireAuth, async (req, res) => {
  res.json({ post: await wanted.closeWanted(currentUser(req), routeId(req.params.id)) });
});

wantedRouter.post('/admin/wanted/:id/remove', requireAdmin, async (req, res) => {
  await wanted.removeWanted(currentUser(req), routeId(req.params.id));
  res.status(204).end();
});
