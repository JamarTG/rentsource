import { Router } from 'express';
import { z } from 'zod';
import { messageInputSchema } from '@rentsource/shared';
import { parseInput, routeId, routeSlug } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { messageLimiter } from '../../middleware/rateLimit.js';
import * as messagesService from './messages.service.js';

export const messagesRouter = Router();

messagesRouter.post(
  '/listings/:slug/conversations',
  requireAuth,
  requireVerifiedEmail,
  messageLimiter,
  async (req, res) => {
    const { body } = parseInput(messageInputSchema, req.body);
    const id = await messagesService.startConversation(
      currentUser(req),
      routeSlug(req.params.slug),
      body,
    );
    res.status(201).json({ id });
  },
);

messagesRouter.get('/listings/:slug/conversation', requireAuth, async (req, res) => {
  res.json({
    id: await messagesService.conversationForListing(currentUser(req), routeSlug(req.params.slug)),
  });
});

messagesRouter.get('/my/conversations', requireAuth, async (req, res) => {
  res.json({ items: await messagesService.listConversations(currentUser(req)) });
});

messagesRouter.get('/my/conversations/unread', requireAuth, async (req, res) => {
  res.json({ unread: await messagesService.unreadCount(currentUser(req)) });
});

const threadQuery = z.object({ after: z.coerce.number().int().positive().optional() });

messagesRouter.get('/my/conversations/:id', requireAuth, async (req, res) => {
  const { after } = parseInput(threadQuery, req.query);
  res.json(await messagesService.getThread(currentUser(req), routeId(req.params.id), after));
});

messagesRouter.post(
  '/my/conversations/:id/messages',
  requireAuth,
  requireVerifiedEmail,
  messageLimiter,
  async (req, res) => {
    const { body } = parseInput(messageInputSchema, req.body);
    const message = await messagesService.sendMessage(
      currentUser(req),
      routeId(req.params.id),
      body,
    );
    res.status(201).json({ message });
  },
);
