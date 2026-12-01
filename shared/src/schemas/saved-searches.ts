import { z } from 'zod';
import { listingSearchSchema } from './listings.js';

export const MAX_SAVED_SEARCHES = 20;

export const savedSearchQuerySchema = listingSearchSchema.omit({ sort: true, page: true });

export type SavedSearchQuery = z.infer<typeof savedSearchQuerySchema>;

export const savedSearchInputSchema = z.object({
  query: savedSearchQuerySchema,
  emailAlerts: z.boolean().default(true),
});

export const savedSearchUpdateSchema = z.object({ emailAlerts: z.boolean() });

export type SavedSearchInput = z.input<typeof savedSearchInputSchema>;
