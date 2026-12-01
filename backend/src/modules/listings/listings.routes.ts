import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { listingSearchSchema } from '@rentsource/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/index.js';
import { notFound, unauthorized } from '../../lib/errors.js';
import { parseInput, routeSlug } from '../../lib/validation.js';
import { contactLimiter } from '../../middleware/rateLimit.js';
import { getListingContact } from './contact.service.js';
import {
  getListingDetail,
  recentListings,
  searchListings,
  similarListings,
} from './listings.public.js';

/** Public listing pages and search. No login needed, except for owner contact details. */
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

/**
 * Owner contact details, deliberately kept out of the public listing response so they
 * can't be scraped by anonymous visitors. Signed-in users only, and rate limited.
 */
listingsRouter.get('/:slug/contact', contactLimiter, async (req, res) => {
  if (!req.user) throw unauthorized('Sign in to see contact details.');
  const result = await getListingDetail(routeSlug(req.params.slug), req.user);
  if (!result) throw notFound('This listing is not available.');

  const [owner] = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email })
    .from(users)
    .where(eq(users.id, result.listing.ownerId))
    .limit(1);
  if (!owner) throw notFound('This listing is not available.');
  res.json({ contact: await getListingContact(owner) });
});
