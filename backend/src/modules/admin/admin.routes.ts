import { Router } from 'express';
import { z } from 'zod';
import {
  adminUsersQuerySchema,
  banUserSchema,
  grantPromotionSchema,
  LISTING_STATUSES,
  moderationReasonSchema,
  packageInputSchema,
  packageUpdateSchema,
  approveVerificationSchema,
  messageInputSchema,
  verificationDecisionSchema,
  VERIFICATION_STATUSES,
} from '@rentsource/shared';
import { parseInput, routeId } from '../../lib/validation.js';
import { currentUser, requireAdmin } from '../../middleware/auth.js';
import * as moderation from './moderation.service.js';
import * as promotions from '../promotions/promotions.service.js';
import * as packages from '../payments/packages.service.js';
import * as adminUsers from './users.service.js';
import { getOverview } from './overview.service.js';
import * as reports from '../reports/reports.service.js';
import * as conversationReports from '../reports/conversation-reports.service.js';
import * as ratingsService from '../ratings/ratings.service.js';
import * as verification from '../verification/verification.service.js';
import { messageUserAsStaff, staffConversationWith } from '../messages/messages.service.js';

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
  await promotions.cancelPromotion(currentUser(req), routeId(req.params.id));
  res.status(204).end();
});

adminRouter.get('/packages', async (_req, res) => {
  res.json({ packages: await packages.listPackages() });
});

adminRouter.post('/packages', async (req, res) => {
  const input = parseInput(packageInputSchema, req.body);
  res.status(201).json({ package: await packages.createPackage(currentUser(req), input) });
});

adminRouter.patch('/packages/:id', async (req, res) => {
  const input = parseInput(packageUpdateSchema, req.body);
  res.json({
    package: await packages.updatePackage(currentUser(req), routeId(req.params.id), input),
  });
});

adminRouter.get('/overview', async (_req, res) => {
  res.json(await getOverview());
});

adminRouter.get('/users', async (req, res) => {
  res.json(await adminUsers.listUsers(parseInput(adminUsersQuerySchema, req.query)));
});

adminRouter.get('/users/:id', async (req, res) => {
  res.json({ user: await adminUsers.getUserDetail(routeId(req.params.id)) });
});

adminRouter.post('/users/:id/ban', async (req, res) => {
  const { reason } = parseInput(banUserSchema, req.body);
  const id = routeId(req.params.id);
  await adminUsers.banUser(currentUser(req), id, reason);
  res.json({ user: await adminUsers.getUserDetail(id) });
});

adminRouter.post('/users/:id/unban', async (req, res) => {
  const id = routeId(req.params.id);
  await adminUsers.unbanUser(currentUser(req), id);
  res.json({ user: await adminUsers.getUserDetail(id) });
});

adminRouter.post('/users/:id/confirm-email', async (req, res) => {
  const id = routeId(req.params.id);
  await adminUsers.confirmUserEmail(currentUser(req), id);
  res.json({ user: await adminUsers.getUserDetail(id) });
});

const reportsQuery = z.object({ status: z.enum(['open', 'resolved']).default('open') });

adminRouter.get('/reports', async (req, res) => {
  const { status } = parseInput(reportsQuery, req.query);
  res.json({ items: await reports.listReportGroups(status === 'open') });
});

adminRouter.get('/conversation-reports', async (req, res) => {
  const { status } = parseInput(reportsQuery, req.query);
  res.json({ items: await conversationReports.listConversationReports(status === 'open') });
});

const conversationReportResolution = z.object({ resolution: z.enum(['dismissed', 'actioned']) });

adminRouter.post('/conversation-reports/:id/resolve', async (req, res) => {
  const { resolution } = parseInput(conversationReportResolution, req.body);
  await conversationReports.resolveConversationReport(
    currentUser(req),
    routeId(req.params.id),
    resolution,
  );
  res.status(204).end();
});

const ratingsQuery = z.object({ status: z.enum(['open', 'reviewed']).default('open') });

adminRouter.get('/ratings', async (req, res) => {
  const { status } = parseInput(ratingsQuery, req.query);
  res.json({ items: await ratingsService.listReportedRatings(status) });
});

adminRouter.post('/ratings/:id/hide', async (req, res) => {
  await ratingsService.reviewRating(currentUser(req), routeId(req.params.id), true);
  res.status(204).end();
});

adminRouter.post('/ratings/:id/keep', async (req, res) => {
  await ratingsService.reviewRating(currentUser(req), routeId(req.params.id), false);
  res.status(204).end();
});

adminRouter.post('/listings/:id/reports/dismiss', async (req, res) => {
  await reports.dismissReports(currentUser(req), routeId(req.params.id));
  res.status(204).end();
});

adminRouter.post('/listings/:id/reports/remove', async (req, res) => {
  const { reason } = parseInput(moderationReasonSchema, req.body);
  await reports.removeReportedListing(currentUser(req), routeId(req.params.id), reason);
  res.status(204).end();
});

// Business verification: staff confirm details by phone, take payment offline, then approve.
const verificationQuery = z.object({ status: z.enum(VERIFICATION_STATUSES).default('pending') });

adminRouter.get('/verifications', async (req, res) => {
  const { status } = parseInput(verificationQuery, req.query);
  res.json({ items: await verification.listVerifications(status) });
});

adminRouter.post('/verifications/:id/approve', async (req, res) => {
  const { paymentNote } = parseInput(approveVerificationSchema, req.body);
  await verification.approveVerification(currentUser(req), routeId(req.params.id), paymentNote);
  res.status(204).end();
});

/** Rejects a pending request or revokes an approved one. */
adminRouter.post('/verifications/:id/decline', async (req, res) => {
  const { reason } = parseInput(verificationDecisionSchema, req.body);
  await verification.declineVerification(currentUser(req), routeId(req.params.id), reason);
  res.status(204).end();
});

// Staff messaging: an admin writes to a user, who sees it from the "RentSource team".
adminRouter.get('/users/:id/conversation', async (req, res) => {
  res.json({ id: await staffConversationWith(currentUser(req), routeId(req.params.id)) });
});

adminRouter.post('/users/:id/messages', async (req, res) => {
  const { body } = parseInput(messageInputSchema, req.body);
  const id = await messageUserAsStaff(currentUser(req), routeId(req.params.id), body);
  res.status(201).json({ id });
});
