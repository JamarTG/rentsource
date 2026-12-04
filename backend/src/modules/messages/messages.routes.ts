import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { MAX_PHOTO_BYTES, messageInputSchema } from '@rentsource/shared';
import { badRequest } from '../../lib/errors.js';
import { parseInput, routeId, routeSlug } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { chatPhotoLimiter, messageLimiter, uploadLimiter } from '../../middleware/rateLimit.js';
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

/** Unsend one of your own messages (within 15 minutes). */
messagesRouter.delete('/my/conversations/:id/messages/:messageId', requireAuth, async (req, res) => {
  await messagesService.deleteMessage(
    currentUser(req),
    routeId(req.params.id),
    routeId(req.params.messageId),
  );
  res.status(204).end();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 1, parts: 2 },
});
const captionSchema = z.object({ caption: z.string().trim().max(2000).optional() });

/** A photo in a chat, with an optional caption (multipart: "photo" and "caption"). */
messagesRouter.post(
  '/my/conversations/:id/photos',
  requireAuth,
  requireVerifiedEmail,
  messageLimiter,
  chatPhotoLimiter,
  uploadLimiter,
  upload.single('photo'),
  async (req, res) => {
    if (!req.file) throw badRequest('Choose a photo to send.', 'photo_missing');
    const { caption } = parseInput(captionSchema, req.body ?? {});
    const message = await messagesService.sendPhoto(
      currentUser(req),
      routeId(req.params.id),
      req.file.buffer,
      caption ?? '',
    );
    res.status(201).json({ message });
  },
);
