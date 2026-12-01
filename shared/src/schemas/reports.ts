import { z } from 'zod';
import { REPORT_REASONS } from '../constants/reports.js';

export const reportInputSchema = z.object({
  reason: z.enum(REPORT_REASONS, { error: 'Choose a reason' }),
  details: z
    .string()
    .trim()
    .max(500, 'Use 500 characters or fewer')
    .optional()
    .transform((v) => (v ? v : null)),
});

export type ReportInput = z.input<typeof reportInputSchema>;
