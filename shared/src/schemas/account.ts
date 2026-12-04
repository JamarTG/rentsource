import { z } from 'zod';
import { fullNameSchema, passwordSchema } from './auth.js';

/** Accepts common Jamaican/international formats: +1 876 555 1234, (876) 555-1234, 8765551234. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[\d\s().-]{7,20}$/, 'Enter a valid phone number');

export const updateProfileSchema = z.object({
  fullName: fullNameSchema,
  phone: z.union([phoneSchema, z.literal('')]).transform((v) => (v === '' ? null : v)),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(128),
  newPassword: passwordSchema,
});

/** Deleting an account needs the password, so a borrowed session can't do it. */
/**
 * Accounts with a password confirm with it. Accounts made with Google (no password yet)
 * type DELETE instead.
 */
export const deleteAccountSchema = z.object({
  password: z.string().max(128).optional(),
  confirm: z.string().max(20).optional(),
});

export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
