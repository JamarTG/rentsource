import { z } from 'zod';

export const MESSAGE_MAX_LENGTH = 2000;

export const messageInputSchema = z.object({
  body: z
    .string({ error: 'Write a message' })
    .trim()
    .min(1, 'Write a message')
    .max(MESSAGE_MAX_LENGTH, `Use ${MESSAGE_MAX_LENGTH.toLocaleString('en')} characters or fewer`),
});

export type MessageInput = z.input<typeof messageInputSchema>;
