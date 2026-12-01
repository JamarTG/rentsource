import { Router } from 'express';
import { routeId } from '../../lib/validation.js';
import { currentUser, requireAuth } from '../../middleware/auth.js';
import * as service from './favourites.service.js';

export const favouritesRouter = Router();
favouritesRouter.use(requireAuth);

favouritesRouter.get('/', async (req, res) => {
  res.json({ items: await service.listFavourites(currentUser(req)) });
});

favouritesRouter.get('/ids', async (req, res) => {
  res.json({ ids: await service.favouriteIds(currentUser(req)) });
});

favouritesRouter.put('/:listingId', async (req, res) => {
  await service.addFavourite(currentUser(req), routeId(req.params.listingId));
  res.status(204).end();
});

favouritesRouter.delete('/:listingId', async (req, res) => {
  await service.removeFavourite(currentUser(req), routeId(req.params.listingId));
  res.status(204).end();
});
