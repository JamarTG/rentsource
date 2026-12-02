import { z } from 'zod';
import { MAX_PRICE_CENTS, PRICE_PERIODS } from '../constants/listings.js';
import { addDays, jamaicaToday } from '../dates.js';

export const WANTED_DAYS = 30;
export const MAX_OPEN_WANTED = 5;
/** "Needed soon" means needed within this many days. */
export const WANTED_SOON_DAYS = 7;
export const WANTED_SORTS = ['newest', 'soonest'] as const;
export type WantedSort = (typeof WANTED_SORTS)[number];

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date');
const optionalDay = z
  .union([day, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const wantedInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Use at least 5 characters')
      .max(120, 'Use 120 characters or fewer'),
    description: z
      .string()
      .trim()
      .min(10, 'Add a little more detail (at least 10 characters)')
      .max(2000, 'Use 2,000 characters or fewer'),
    categoryId: z.number({ error: 'Choose a category' }).int().positive('Choose a category'),
    parishId: z.number({ error: 'Choose a parish' }).int().positive('Choose a parish'),
    budgetCents: z
      .union([
        z
          .number()
          .int()
          .positive('Must be more than J$0')
          .max(MAX_PRICE_CENTS, 'That amount is too large'),
        z.null(),
      ])
      .optional()
      .transform((v) => v ?? null),
    budgetPeriod: z
      .union([z.enum(PRICE_PERIODS), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    neededFrom: optionalDay,
    neededUntil: optionalDay,
  })
  .superRefine((v, ctx) => {
    const today = jamaicaToday();
    if (v.neededFrom && v.neededFrom < today) {
      ctx.addIssue({
        code: 'custom',
        path: ['neededFrom'],
        message: "The date can't be in the past",
      });
    }
    if (v.neededFrom && v.neededFrom > addDays(today, 365)) {
      ctx.addIssue({
        code: 'custom',
        path: ['neededFrom'],
        message: 'Choose a date within the next year',
      });
    }
    if (v.neededUntil && v.neededFrom && v.neededUntil < v.neededFrom) {
      ctx.addIssue({
        code: 'custom',
        path: ['neededUntil'],
        message: 'Must be on or after the start date',
      });
    }
    if (v.budgetCents && !v.budgetPeriod) {
      ctx.addIssue({
        code: 'custom',
        path: ['budgetPeriod'],
        message: 'Choose per day, week, etc.',
      });
    }
  });

export type WantedInput = z.input<typeof wantedInputSchema>;
