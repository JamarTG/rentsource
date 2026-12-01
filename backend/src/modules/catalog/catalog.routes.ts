import { Router } from 'express';
import { listCategoryTree, listParishes } from './catalog.service.js';

export const catalogRouter = Router();

// Reference data changes rarely; let browsers and CDNs cache it briefly.
const CACHE_HEADER = 'public, max-age=300';

catalogRouter.get('/categories', async (_req, res) => {
  res.set('Cache-Control', CACHE_HEADER).json({ categories: await listCategoryTree() });
});

catalogRouter.get('/parishes', async (_req, res) => {
  res.set('Cache-Control', CACHE_HEADER).json({ parishes: await listParishes() });
});
