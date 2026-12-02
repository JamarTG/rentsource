import { z } from 'zod';
import { RATING_COMMENT_MAX, RATING_REPORT_REASONS } from '../constants/ratings.js';

export const ratingInputSchema = z.object({
  stars: z
    .number({ error: 'Choose a star rating' })
    .int('Choose a star rating')
    .min(1, 'Choose a star rating')
    .max(5, 'Choose a star rating'),
  comment: z
    .string()
    .trim()
    .max(RATING_COMMENT_MAX, `Use ${RATING_COMMENT_MAX} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : null)),
});

export type RatingInput = z.input<typeof ratingInputSchema>;

export const ratingReportInputSchema = z.object({
  reason: z.enum(RATING_REPORT_REASONS, { error: 'Choose a reason' }),
  details: z
    .string()
    .trim()
    .max(500, 'Use 500 characters or fewer')
    .optional()
    .transform((v) => (v ? v : null)),
});
