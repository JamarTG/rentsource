import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { env, isProduction } from '../../../config/env.js';
import { badRequest } from '../../../lib/errors.js';
import type { CheckoutRequest, PaymentProvider, WebhookEvent } from './provider.js';

export const TEST_SIGNATURE_HEADER = 'x-rentsource-test-signature';

const eventSchema = z.object({
  id: z.string().min(1).max(191),
  type: z.enum(['payment.succeeded', 'payment.failed']),
  data: z.object({
    reference: z.string().min(1).max(191),
    amountCents: z.number().int().nonnegative(),
    currency: z.string().length(3),
    failureReason: z.string().max(500).optional(),
  }),
});

function secret(): string {
  if (isProduction || !env.PAYMENT_TEST_WEBHOOK_SECRET) {
    throw new Error('The test payment provider is disabled.');
  }
  return env.PAYMENT_TEST_WEBHOOK_SECRET;
}

const sign = (body: Buffer) => createHmac('sha256', secret()).update(body).digest('hex');

export const testProvider: PaymentProvider = {
  name: 'test',
  isTestMode: true,

  async createCheckout(request: CheckoutRequest) {
    secret();
    return { checkoutUrl: `${env.APP_URL}/checkout/test/${encodeURIComponent(request.reference)}` };
  },

  parseWebhook(rawBody, headers): WebhookEvent {
    const given = headers[TEST_SIGNATURE_HEADER];
    const expected = Buffer.from(sign(rawBody), 'hex');
    const actual =
      typeof given === 'string' && /^[0-9a-f]{64}$/.test(given) ? Buffer.from(given, 'hex') : null;
    if (!actual || !timingSafeEqual(actual, expected)) {
      throw badRequest('Invalid webhook signature.', 'invalid_signature');
    }
    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw badRequest('Invalid webhook body.', 'invalid_payload');
    }
    const parsed = eventSchema.safeParse(json);
    if (!parsed.success) throw badRequest('Invalid webhook body.', 'invalid_payload');
    const { id, type, data } = parsed.data;
    return { eventId: id, type, ...data, payload: json };
  },
};

export function simulateTestWebhook(
  outcome: 'success' | 'decline',
  payment: { reference: string; amountCents: number; currency: string },
): { body: Buffer; headers: Record<string, string> } {
  const event = {
    id: `evt_test_${randomBytes(12).toString('hex')}`,
    type: outcome === 'success' ? 'payment.succeeded' : 'payment.failed',
    data: {
      reference: payment.reference,
      amountCents: payment.amountCents,
      currency: payment.currency,
      ...(outcome === 'decline' ? { failureReason: 'The test card was declined.' } : {}),
    },
  };
  const body = Buffer.from(JSON.stringify(event));
  return { body, headers: { [TEST_SIGNATURE_HEADER]: sign(body) } };
}
