import { Router } from 'express';
import { reportInputSchema } from '@rentsource/shared';
import { parseInput, routeSlug } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { reportLimiter } from '../../middleware/rateLimit.js';
import { reportListing } from './reports.service.js';

export const reportsRouter = Router();

reportsRouter.post(
  '/listings/:slug/reports',
  requireAuth,
  requireVerifiedEmail,
  reportLimiter,
  async (req, res) => {
    const { reason, details } = parseInput(reportInputSchema, req.body);
    const result = await reportListing(
      currentUser(req),
      routeSlug(req.params.slug),
      reason,
      details,
    );
    res.status(result.alreadyReported ? 200 : 201).json(result);
  },
);
