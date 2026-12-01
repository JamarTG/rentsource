import { Router } from 'express';
import { savedSearchInputSchema, savedSearchUpdateSchema } from '@rentsource/shared';
import { parseInput, routeId } from '../../lib/validation.js';
import { currentUser, requireAuth } from '../../middleware/auth.js';
import * as service from './saved-searches.service.js';

export const savedSearchesRouter = Router();
savedSearchesRouter.use(requireAuth);

savedSearchesRouter.get('/', async (req, res) => {
  res.json({ items: await service.listSavedSearches(currentUser(req)) });
});

savedSearchesRouter.post('/', async (req, res) => {
  const { query, emailAlerts } = parseInput(savedSearchInputSchema, req.body);
  res
    .status(201)
    .json({ savedSearch: await service.saveSearch(currentUser(req), query, emailAlerts) });
});

savedSearchesRouter.patch('/:id', async (req, res) => {
  const { emailAlerts } = parseInput(savedSearchUpdateSchema, req.body);
  res.json({
    savedSearch: await service.updateSavedSearch(
      currentUser(req),
      routeId(req.params.id),
      emailAlerts,
    ),
  });
});

savedSearchesRouter.delete('/:id', async (req, res) => {
  await service.deleteSavedSearch(currentUser(req), routeId(req.params.id));
  res.status(204).end();
});
