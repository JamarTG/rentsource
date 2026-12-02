import { Router } from 'express';
import { ratingInputSchema, ratingReportInputSchema } from '@rentsource/shared';
import { parseInput, routeId } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { reportLimiter } from '../../middleware/rateLimit.js';
import { rateRequest, reportRating } from './ratings.service.js';

export const ratingsRouter = Router();

ratingsRouter.put(
  '/my/enquiries/:id/rating',
  requireAuth,
  requireVerifiedEmail,
  async (req, res) => {
    const input = parseInput(ratingInputSchema, req.body);
    await rateRequest(currentUser(req), routeId(req.params.id), input);
    res.status(204).end();
  },
);

ratingsRouter.post(
  '/ratings/:id/reports',
  requireAuth,
  requireVerifiedEmail,
  reportLimiter,
  async (req, res) => {
    const { reason, details } = parseInput(ratingReportInputSchema, req.body);
    const result = await reportRating(currentUser(req), routeId(req.params.id), reason, details);
    res.status(result.alreadyReported ? 200 : 201).json(result);
  },
);
