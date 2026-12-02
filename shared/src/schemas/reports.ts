import { z } from 'zod';
import { CONVERSATION_REPORT_REASONS, REPORT_REASONS } from '../constants/reports.js';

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

export const conversationReportInputSchema = z.object({
  reason: z.enum(CONVERSATION_REPORT_REASONS, { error: 'Choose a reason' }),
  details: reportInputSchema.shape.details,
});

export type ConversationReportInput = z.input<typeof conversationReportInputSchema>;
