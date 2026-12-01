import { Router } from 'express';
import { z } from 'zod';
import {
  grantPromotionSchema,
  LISTING_STATUSES,
  moderationReasonSchema,
  packageInputSchema,
  packageUpdateSchema,
} from '@rentsource/shared';
import { parseInput, routeId } from '../../lib/validation.js';
import { currentUser, requireAdmin } from '../../middleware/auth.js';
import * as moderation from './moderation.service.js';
import * as promotions from '../promotions/promotions.service.js';
import * as packages from '../payments/packages.service.js';

/** Admin-only API. Every route below requires an admin session. */
export const adminRouter = Router();
adminRouter.use(requireAdmin);

const listQuerySchema = z.object({
  status: z.enum(LISTING_STATUSES).default('pending_review'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

adminRouter.get('/listings', async (req, res) => {
  const { status, page } = parseInput(listQuerySchema, req.query);
  res.json(await moderation.listForModeration(status, page));
});

adminRouter.get('/listings/:id', async (req, res) => {
  res.json({ listing: await moderation.getAdminListing(routeId(req.params.id)) });
});

adminRouter.post('/listings/:id/approve', async (req, res) => {
  res.json({ listing: await moderation.approveListing(currentUser(req), routeId(req.params.id)) });
});

adminRouter.post('/listings/:id/reject', async (req, res) => {
  const { reason } = parseInput(moderationReasonSchema, req.body);
  res.json({
    listing: await moderation.rejectListing(currentUser(req), routeId(req.params.id), reason),
  });
});

adminRouter.post('/listings/:id/suspend', async (req, res) => {
  const { reason } = parseInput(moderationReasonSchema, req.body);
  res.json({
    listing: await moderation.suspendListing(currentUser(req), routeId(req.params.id), reason),
  });
});

adminRouter.post('/listings/:id/reinstate', async (req, res) => {
  res.json({
    listing: await moderation.reinstateListing(currentUser(req), routeId(req.params.id)),
  });
});

// Promotions: granted by staff for now (e.g. after a bank transfer); online purchase comes with payments.
adminRouter.post('/listings/:id/promotions', async (req, res) => {
  const { type, days } = parseInput(grantPromotionSchema, req.body);
  const id = routeId(req.params.id);
  await promotions.grantPromotion(currentUser(req), id, type, days);
  res.status(201).json({ listing: await moderation.getAdminListing(id) });
});

adminRouter.delete('/promotions/:id', async (req, res) => {
  await promotions.cancelPromotion(routeId(req.params.id));
  res.status(204).end();
});

adminRouter.get('/packages', async (_req, res) => {
  res.json({ packages: await packages.listPackages() });
});

adminRouter.post('/packages', async (req, res) => {
  const input = parseInput(packageInputSchema, req.body);
  res.status(201).json({ package: await packages.createPackage(input) });
});

adminRouter.patch('/packages/:id', async (req, res) => {
  const input = parseInput(packageUpdateSchema, req.body);
  res.json({ package: await packages.updatePackage(routeId(req.params.id), input) });
});
