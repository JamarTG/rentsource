import { z } from 'zod';
import { phoneSchema } from './account.js';

export const VERIFICATION_STATUSES = ['pending', 'approved', 'rejected', 'revoked'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/** What a business sends to get verified. Staff check it by phone before approving. */
export const verificationApplicationSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Enter the business name')
    .max(120, 'Use 120 characters or fewer'),
  registrationNumber: z
    .string()
    .trim()
    .min(3, 'Enter the registration number or TRN')
    .max(40, 'Use 40 characters or fewer'),
  phone: phoneSchema,
  address: z
    .string()
    .trim()
    .min(5, 'Enter the business address')
    .max(200, 'Use 200 characters or fewer'),
  website: z
    .union([z.url('Enter a full web address, like https://…').max(200), z.literal('')])
    .optional()
    .transform((v) => (v ? v : null)),
});

/** Approving records how the business paid, since payment is arranged offline for now. */
export const approveVerificationSchema = z.object({
  paymentNote: z
    .string()
    .trim()
    .min(3, 'Say how they paid (e.g. bank transfer and reference)')
    .max(200, 'Use 200 characters or fewer'),
});

export const verificationDecisionSchema = z.object({
  reason: z.string().trim().min(10, 'Give a clear reason (at least 10 characters)').max(500),
});

export type VerificationApplicationInput = z.input<typeof verificationApplicationSchema>;
export type VerificationApplication = z.output<typeof verificationApplicationSchema>;
