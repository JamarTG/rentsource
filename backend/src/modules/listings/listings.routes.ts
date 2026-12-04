import { Router } from 'express';
import { listingSearchSchema } from '@rentsource/shared';
import { HttpError, notFound } from '../../lib/errors.js';
import { parseInput, routeSlug } from '../../lib/validation.js';
import {
  findFormerListing,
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
  const slug = routeSlug(req.params.slug);
  const result = await getListingDetail(slug, req.user);
  if (!result) {
    // Was live once: "gone" rather than "never existed", so the page can offer similar items.
    if (await findFormerListing(slug))
      throw new HttpError(410, 'listing_gone', 'This listing is no longer available.');
    throw notFound('This listing is not available.');
  }
  const similar = result.detail.isPreview ? [] : await similarListings(result.listing);
  res.json({ listing: result.detail, similar });
});

/** Live listings like a removed one, for its "No longer available" page. */
listingsRouter.get('/:slug/similar', async (req, res) => {
  const former = await findFormerListing(routeSlug(req.params.slug));
  res.json({ items: former ? await similarListings(former, 8) : [] });
});
