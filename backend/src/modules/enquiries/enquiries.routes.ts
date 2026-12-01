import { Router } from 'express';
import { z } from 'zod';
import {
  ENQUIRY_STATUSES,
  enquiryInputSchema,
  enquiryStatusUpdateSchema,
} from '@rentsource/shared';
import { parseInput, routeId, routeSlug } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { enquiryLimiter } from '../../middleware/rateLimit.js';
import * as enquiriesService from './enquiries.service.js';

/** Rental requests: sending one (renters) and managing received ones (owners). */
export const enquiriesRouter = Router();

enquiriesRouter.post(
  '/listings/:slug/enquiries',
  requireVerifiedEmail,
  enquiryLimiter,
  async (req, res) => {
    const data = parseInput(enquiryInputSchema, req.body);
    const enquiry = await enquiriesService.createEnquiry(
      currentUser(req),
      routeSlug(req.params.slug),
      data,
    );
    res.status(201).json({ id: enquiry.id });
  },
);

const receivedQuery = z.object({ status: z.enum(ENQUIRY_STATUSES).optional() });

enquiriesRouter.get('/my/enquiries/received', requireAuth, async (req, res) => {
  const { status } = parseInput(receivedQuery, req.query);
  res.json({ items: await enquiriesService.listReceived(currentUser(req).id, status) });
});

enquiriesRouter.get('/my/enquiries/sent', requireAuth, async (req, res) => {
  res.json({ items: await enquiriesService.listSent(currentUser(req).id) });
});

enquiriesRouter.get('/my/enquiries/summary', requireAuth, async (req, res) => {
  res.json({ newReceived: await enquiriesService.countNewReceived(currentUser(req).id) });
});

enquiriesRouter.post('/my/enquiries/received/seen', requireAuth, async (req, res) => {
  await enquiriesService.markReceivedSeen(currentUser(req).id);
  res.status(204).end();
});

enquiriesRouter.patch('/my/enquiries/:id', requireAuth, async (req, res) => {
  const { status } = parseInput(enquiryStatusUpdateSchema, req.body);
  await enquiriesService.updateStatus(currentUser(req), routeId(req.params.id), status);
  res.status(204).end();
});
