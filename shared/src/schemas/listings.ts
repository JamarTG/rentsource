import { z } from 'zod';
import {
  AVAILABILITY_STATUSES,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  MAX_PRICE_CENTS,
  PRICE_PERIODS,
  SEARCH_SORTS,
} from '../constants/listings.js';
import { addDays, jamaicaToday } from '../dates.js';

/** Optional free text: trims, and stores empty strings as null. */
const optionalText = (max: number) =>
  z
    .union([z.string().trim().max(max, `Must be ${max} characters or fewer`), z.null()])
    .optional()
    .transform((v) => (v ? v : null));

const centsSchema = z
  .number({ error: 'Enter an amount' })
  .int('Enter a whole amount in cents')
  .positive('Must be more than J$0')
  .max(MAX_PRICE_CENTS, 'That amount is too large');

export const listingInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Use at least 5 characters')
      .max(120, 'Use 120 characters or fewer'),
    categoryId: z.number({ error: 'Choose a category' }).int().positive('Choose a category'),
    description: z
      .string()
      .trim()
      .min(
        DESCRIPTION_MIN_LENGTH,
        `Describe the item in at least ${DESCRIPTION_MIN_LENGTH} characters`,
      )
      .max(DESCRIPTION_MAX_LENGTH, 'Use 5,000 characters or fewer'),
    priceCents: centsSchema,
    pricePeriod: z.enum(PRICE_PERIODS, { error: 'Choose a pricing period' }),
    parishId: z.number({ error: 'Choose a parish' }).int().positive('Choose a parish'),
    pickupAvailable: z.boolean(),
    deliveryAvailable: z.boolean(),
    deliveryNotes: optionalText(500),
    deliveryFeeCents: z
      .union([
        z
          .number()
          .int('Enter a valid fee')
          .min(0, "The fee can't be negative")
          .max(MAX_PRICE_CENTS, 'That fee is too large'),
        z.null(),
      ])
      .optional()
      .transform((v) => v ?? null),
    availabilityStatus: z.enum(AVAILABILITY_STATUSES),
    /**
     * For "Currently unavailable" only, optional: the day it's free again ("YYYY-MM-DD").
     * Renters see "Available from …"; on that day it switches to "Ask owner about dates".
     */
    availableFrom: z
      .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    conditions: optionalText(2000),
  })
  .refine((l) => !l.availableFrom || l.availableFrom > jamaicaToday(), {
    path: ['availableFrom'],
    message: 'Pick a date after today',
  })
  .refine((l) => !l.availableFrom || l.availableFrom <= addDays(jamaicaToday(), 365), {
    path: ['availableFrom'],
    message: 'Pick a date within the next year',
  })
  .refine((l) => l.pickupAvailable || l.deliveryAvailable, {
    path: ['pickupAvailable'],
    message: 'Offer pickup, delivery or both',
  });

export type ListingInput = z.input<typeof listingInputSchema>;

/** Query-string values arrive as strings; empty ones are treated as "not set". */
const fromQuery = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

const slugParam = z.string().regex(/^[a-z0-9-]{1,100}$/);

export const listingSearchSchema = z.object({
  q: fromQuery(z.string().trim().max(100)),
  category: fromQuery(slugParam),
  parish: fromQuery(slugParam),
  /** Whole Jamaican dollars. */
  minPrice: fromQuery(
    z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_PRICE_CENTS / 100),
  ),
  maxPrice: fromQuery(
    z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_PRICE_CENTS / 100),
  ),
  period: fromQuery(z.enum(PRICE_PERIODS)),
  available: fromQuery(z.enum(['1'])),
  delivery: fromQuery(z.enum(['1', 'free'])),
  pickup: fromQuery(z.enum(['1'])),
  new: fromQuery(z.enum(['1'])),
  sort: fromQuery(z.enum(SEARCH_SORTS)),
  page: fromQuery(z.coerce.number().int().min(1).max(500)),
});

export type ListingSearchParams = z.infer<typeof listingSearchSchema>;

export const moderationReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Give the owner a clear reason (at least 10 characters)')
    .max(500),
});

export const availabilityInputSchema = z.object({
  availabilityStatus: z.enum(AVAILABILITY_STATUSES),
});
export type AvailabilityInput = z.infer<typeof availabilityInputSchema>;
