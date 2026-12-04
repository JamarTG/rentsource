import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { availabilityInputSchema, listingInputSchema, MAX_PHOTO_BYTES } from '@rentsource/shared';
import { badRequest } from '../../lib/errors.js';
import { parseInput, routeId } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { uploadLimiter } from '../../middleware/rateLimit.js';
import * as listingsService from './listings.service.js';
import * as photos from './photos.service.js';

/** The signed-in owner's own listings. Every query is scoped to `req.user`. */
export const myListingsRouter = Router();
myListingsRouter.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 2 },
});

const respond = async (listing: Parameters<typeof listingsService.toOwnerView>[0]) => ({
  listing: await listingsService.toOwnerView(listing),
});

myListingsRouter.get('/', async (req, res) => {
  res.json({ items: await listingsService.listOwnerListings(currentUser(req).id) });
});

myListingsRouter.get('/:id', async (req, res) => {
  const listing = await listingsService.getOwnedListing(
    currentUser(req).id,
    routeId(req.params.id),
  );
  res.json(await respond(listing));
});

/** `?sendToReview=1`: the owner chose to send a flagged listing to staff instead of fixing it. */
const sendToReview = (req: { query: Record<string, unknown> }) => req.query.sendToReview === '1';

// Creating and changing listings requires a confirmed email address.
myListingsRouter.post('/', requireVerifiedEmail, async (req, res) => {
  const data = parseInput(listingInputSchema, req.body);
  res
    .status(201)
    .json(
      await respond(await listingsService.createListing(currentUser(req), data, sendToReview(req))),
    );
});

myListingsRouter.put('/:id', requireVerifiedEmail, async (req, res) => {
  const data = parseInput(listingInputSchema, req.body);
  res.json(
    await respond(
      await listingsService.updateListing(
        currentUser(req),
        routeId(req.params.id),
        data,
        sendToReview(req),
      ),
    ),
  );
});

myListingsRouter.delete('/:id', async (req, res) => {
  await listingsService.deleteListing(currentUser(req), routeId(req.params.id));
  res.status(204).end();
});

myListingsRouter.post('/:id/submit', requireVerifiedEmail, async (req, res) => {
  res.json(
    await respond(
      await listingsService.submitForReview(
        currentUser(req),
        routeId(req.params.id),
        sendToReview(req),
      ),
    ),
  );
});

myListingsRouter.post('/:id/availability', async (req, res) => {
  const { availabilityStatus } = parseInput(availabilityInputSchema, req.body);
  res.json(
    await respond(
      await listingsService.setAvailability(
        currentUser(req),
        routeId(req.params.id),
        availabilityStatus,
      ),
    ),
  );
});

myListingsRouter.post('/:id/pause', async (req, res) => {
  res.json(
    await respond(await listingsService.pauseListing(currentUser(req), routeId(req.params.id))),
  );
});

myListingsRouter.post('/:id/resume', async (req, res) => {
  res.json(
    await respond(await listingsService.resumeListing(currentUser(req), routeId(req.params.id))),
  );
});

myListingsRouter.post('/:id/renew', async (req, res) => {
  res.json(
    await respond(await listingsService.renewListing(currentUser(req), routeId(req.params.id))),
  );
});

myListingsRouter.post(
  '/:id/photos',
  requireVerifiedEmail,
  uploadLimiter,
  upload.single('photo'),
  async (req, res) => {
    if (!req.file) throw badRequest('Choose a photo to upload.', 'photo_missing');
    const user = currentUser(req);
    const id = routeId(req.params.id);
    await photos.addPhoto(user, id, req.file.buffer);
    res.status(201).json(await respond(await listingsService.getOwnedListing(user.id, id)));
  },
);

myListingsRouter.delete('/:id/photos/:photoId', async (req, res) => {
  const user = currentUser(req);
  const id = routeId(req.params.id);
  await photos.deletePhoto(user, id, routeId(req.params.photoId));
  res.json(await respond(await listingsService.getOwnedListing(user.id, id)));
});

const orderSchema = z.object({ photoIds: z.array(z.number().int().positive()).max(50) });

myListingsRouter.put('/:id/photos/order', async (req, res) => {
  const user = currentUser(req);
  const id = routeId(req.params.id);
  const { photoIds } = parseInput(orderSchema, req.body);
  await photos.reorderPhotos(user, id, photoIds);
  res.json(await respond(await listingsService.getOwnedListing(user.id, id)));
});
