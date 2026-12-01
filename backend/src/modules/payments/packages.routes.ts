import { Router } from 'express';
import { z } from 'zod';
import { PACKAGE_KINDS } from '@rentsource/shared';
import { parseInput } from '../../lib/validation.js';
import { listActivePackages } from './packages.service.js';

export const packagesRouter = Router();

const querySchema = z.object({ kind: z.enum(PACKAGE_KINDS).optional() });

packagesRouter.get('/', async (req, res) => {
  const { kind } = parseInput(querySchema, req.query);
  res.json({ packages: await listActivePackages(kind) });
});
