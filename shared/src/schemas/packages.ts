import { z } from 'zod';
import {
  SELLABLE_PACKAGE_KINDS,
  PACKAGE_MAX_DAYS,
  PACKAGE_MAX_PRICE_CENTS,
} from '../constants/payments.js';

const packageFields = {
  kind: z.enum(SELLABLE_PACKAGE_KINDS, { error: 'Choose what this package is for' }),
  name: z
    .string({ error: 'Enter a name' })
    .trim()
    .min(2, 'Enter a name')
    .max(80, 'Use 80 characters or fewer'),
  durationDays: z
    .number({ error: 'Enter a number of days' })
    .int('Enter whole days')
    .min(1, 'At least 1 day')
    .max(PACKAGE_MAX_DAYS, `At most ${PACKAGE_MAX_DAYS} days`),
  priceCents: z
    .number({ error: 'Enter a price' })
    .int('Enter a valid price')
    .min(100, 'The price must be at least J$1')
    .max(PACKAGE_MAX_PRICE_CENTS, 'That price is too high'),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
};

export const packageInputSchema = z.object({
  ...packageFields,
  isActive: packageFields.isActive.default(true),
  sortOrder: packageFields.sortOrder.default(0),
});

export const packageUpdateSchema = z.object(packageFields).partial();

export type PackageInput = z.input<typeof packageInputSchema>;
export type PackageUpdate = z.input<typeof packageUpdateSchema>;
