import { z } from 'zod';

export const banUserSchema = z.object({
  reason: z
    .string({ error: 'Give a reason' })
    .trim()
    .min(3, 'Give a reason')
    .max(500, 'Use 500 characters or fewer'),
});

export const adminUsersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'suspended', 'deleted']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export type BanUserInput = z.input<typeof banUserSchema>;
