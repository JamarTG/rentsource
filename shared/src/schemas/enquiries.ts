import { z } from 'zod';
import {
  ENQUIRY_MAX_DAYS_AHEAD,
  ENQUIRY_MESSAGE_MAX,
  ENQUIRY_MESSAGE_MIN,
  ENQUIRY_STATUSES,
  FULFILMENT_OPTIONS,
} from '../constants/enquiries.js';
import { addDays, jamaicaToday } from '../dates.js';
import { phoneSchema } from './account.js';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date');

/** A rental request. The renter's name and email come from their account. */
export const enquiryInputSchema = z
  .object({
    startDate: day,
    endDate: z
      .union([day, z.literal(''), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    fulfilment: z.enum(FULFILMENT_OPTIONS, { error: 'Choose pickup or delivery' }).optional(),
    message: z
      .string()
      .trim()
      .min(ENQUIRY_MESSAGE_MIN, `Write at least ${ENQUIRY_MESSAGE_MIN} characters`)
      .max(
        ENQUIRY_MESSAGE_MAX,
        `Use ${ENQUIRY_MESSAGE_MAX.toLocaleString('en')} characters or fewer`,
      ),
    phone: z
      .union([phoneSchema, z.literal(''), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .superRefine((v, ctx) => {
    // "Today" is evaluated in Jamaica time each time the schema runs.
    const today = jamaicaToday();
    if (v.startDate < today) {
      ctx.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: "The start date can't be in the past",
      });
    } else if (v.startDate > addDays(today, ENQUIRY_MAX_DAYS_AHEAD)) {
      ctx.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'Choose a date within the next year',
      });
    }
    if (v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'The end date must be on or after the start date',
      });
    } else if (v.endDate && v.endDate > addDays(v.startDate, ENQUIRY_MAX_DAYS_AHEAD)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Rentals can be up to a year long',
      });
    }
  });

export type EnquiryInput = z.input<typeof enquiryInputSchema>;

export const enquiryStatusUpdateSchema = z.object({ status: z.enum(ENQUIRY_STATUSES) });
