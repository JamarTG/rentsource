import { z } from 'zod';
import { phoneSchema } from './account.js';

const optionalPhone = z
  .union([phoneSchema, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const contactSettingsSchema = z
  .object({
    showEmail: z.boolean(),
    phoneNumber: optionalPhone,
    showPhone: z.boolean(),
    whatsappNumber: optionalPhone,
    showWhatsapp: z.boolean(),
  })
  .superRefine((s, ctx) => {
    if (s.showPhone && !s.phoneNumber) {
      ctx.addIssue({
        code: 'custom',
        path: ['phoneNumber'],
        message: 'Enter a phone number to show it',
      });
    }
    if (s.showWhatsapp && !s.whatsappNumber) {
      ctx.addIssue({
        code: 'custom',
        path: ['whatsappNumber'],
        message: 'Enter a WhatsApp number to show it',
      });
    }
    if (!s.showEmail && !s.showPhone && !s.showWhatsapp) {
      ctx.addIssue({
        code: 'custom',
        path: ['showEmail'],
        message: 'Keep at least one way for renters to reach you',
      });
    }
  });

export type ContactSettingsInput = z.input<typeof contactSettingsSchema>;
