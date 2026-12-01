import { z } from 'zod';

export const checkoutSchema = z.object({
  packageIds: z
    .array(z.number().int().positive(), { error: 'Choose a package' })
    .min(1, 'Choose a package')
    .max(3, 'Choose at most one package of each type'),
});

export const testPaymentSchema = z.object({
  outcome: z.enum(['success', 'decline']),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
