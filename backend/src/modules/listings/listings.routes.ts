import { Router } from 'express';
import { listingSearchSchema } from '@rentsource/shared';
import { notFound } from '../../lib/errors.js';
import { parseInput, routeSlug } from '../../lib/validation.js';
import {
  getListingDetail,
  recentListings,
  searchListings,
  similarListings,
} from './listings.public.js';

/** Public listing pages and search. No login needed. Owners are reached through messages only. */
export const listingsRouter = Router();

listingsRouter.get('/', async (req, res) => {
  const params = parseInput(listingSearchSchema, req.query);
  res.json(await searchListings(params));
});

listingsRouter.get('/recent', async (_req, res) => {
  res.json({ items: await recentListings(8) });
});

listingsRouter.get('/:slug', async (req, res) => {
  const result = await getListingDetail(routeSlug(req.params.slug), req.user);
  if (!result) throw notFound('This listing is not available.');
  const similar = result.detail.isPreview ? [] : await similarListings(result.listing);
  res.json({ listing: result.detail, similar });
});
