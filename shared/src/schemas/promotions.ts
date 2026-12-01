import { z } from 'zod';
import { PROMOTION_MAX_DAYS, PROMOTION_TYPES } from '../constants/promotions.js';

/** An admin granting a promotion to a listing (paid purchases arrive in Phase 5). */
export const grantPromotionSchema = z.object({
  type: z.enum(PROMOTION_TYPES, { error: 'Choose a promotion type' }),
  days: z.coerce
    .number({ error: 'Enter a number of days' })
    .int('Enter whole days')
    .min(1, 'At least 1 day')
    .max(PROMOTION_MAX_DAYS, `At most ${PROMOTION_MAX_DAYS} days`),
});

export type GrantPromotionInput = z.input<typeof grantPromotionSchema>;
