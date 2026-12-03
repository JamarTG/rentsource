import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { BRAND } from '@rentsource/shared';
import { env } from '../../../config/env.js';
import { badRequest } from '../../../lib/errors.js';
import { logger } from '../../../lib/logger.js';
import type { CheckoutRequest, PaymentProvider, WebhookEvent } from './provider.js';

/**
 * WiPay hosted card checkout for Jamaica (docs.wipayfinancial.com, Payments API).
 *
 * 1. We POST the order to WiPay and get back a checkout page URL to send the owner to.
 * 2. After paying, WiPay sends the owner's browser to our return URL with the result in the
 *    query string. A successful result carries `hash = md5(transaction_id + original_total +
 *    api_key)`, which only WiPay and we can compute, so the result is checked on the server
 *    before the order is fulfilled (see `parseReturn`).
 */

const HOSTS = { sandbox: 'https://jmsb.wipayfinancial.com', live: 'https://jm.wipayfinancial.com' };
/** WiPay's public sandbox account (shared; no real money). */
const SANDBOX_ACCOUNT = '1234567890';
const SANDBOX_API_KEY = '123';

export const WIPAY_RETURN_PATH = '/api/payments/wipay/return';

function credentials() {
  const sandbox = env.WIPAY_ENVIRONMENT === 'sandbox';
  return {
    accountNumber: env.WIPAY_ACCOUNT_NUMBER ?? (sandbox ? SANDBOX_ACCOUNT : ''),
    apiKey: env.WIPAY_API_KEY ?? (sandbox ? SANDBOX_API_KEY : ''),
  };
}

/** WiPay totals have 2 decimals: 250000 cents -> "2500.00". */
export const wipayTotal = (amountCents: number) => (amountCents / 100).toFixed(2);

export function wipayHash(transactionId: string, amountCents: number, apiKey: string): string {
  return createHash('md5')
    .update(transactionId + wipayTotal(amountCents) + apiKey)
    .digest('hex');
}

/**
 * Parish slug -> ISO 3166-2 code, which prefills WiPay's required "State/Region" field.
 * Kingston & St. Andrew is one area here; St. Andrew is the larger of the two.
 */
const PARISH_CODES: Record<string, string> = {
  'kingston-st-andrew': 'JM-02',
  'st-thomas': 'JM-03',
  portland: 'JM-04',
  'st-mary': 'JM-05',
  'st-ann': 'JM-06',
  trelawny: 'JM-07',
  'st-james': 'JM-08',
  hanover: 'JM-09',
  westmoreland: 'JM-10',
  'st-elizabeth': 'JM-11',
  manchester: 'JM-12',
  clarendon: 'JM-13',
  'st-catherine': 'JM-14',
};

/**
 * A Jamaican phone number as WiPay wants it (E.164, e.g. +18765550199), or null if it can't
 * be read confidently, in which case the field is simply left for the owner to fill in.
 */
export function jamaicanPhone(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (raw.trim().startsWith('+') && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  if (digits.length === 7) return `+1876${digits}`;
  if (digits.length === 10 && /^(876|658)/.test(digits)) return `+1${digits}`;
  if (digits.length === 11 && /^1(876|658)/.test(digits)) return `+${digits}`;
  return null;
}

/** "Mary Ann Brown" -> Mary Ann / Brown. One word fills only the first name. */
function nameParts(fullName: string): { fname?: string; lname?: string } {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return {};
  if (words.length === 1) return { fname: words[0]!.slice(0, 30) };
  return { fname: words.slice(0, -1).join(' ').slice(0, 30), lname: words.at(-1)!.slice(0, 30) };
}

/** Prefill fields for WiPay's checkout page: only what we know, so nothing is made up. */
export function prefillFields(customer: CheckoutRequest['customer']) {
  const phone = jamaicanPhone(customer.phone);
  const state = customer.parishSlug ? PARISH_CODES[customer.parishSlug] : undefined;
  return {
    ...nameParts(customer.fullName),
    country: 'JM',
    ...(phone ? { phone } : {}),
    ...(state ? { state } : {}),
  };
}

const requestResponse = z.object({ url: z.url(), message: z.string().optional() });

export const wipayProvider: PaymentProvider = {
  name: 'wipay',
  isTestMode: false,

  /** WiPay recommends order ids of at most 16 characters: "rs" + 14 hex. */
  newReference: () => `rs${randomBytes(7).toString('hex')}`,

  async createCheckout(request: CheckoutRequest) {
    const { accountNumber } = credentials();
    const response = await fetch(`${HOSTS[env.WIPAY_ENVIRONMENT]}/plugins/payments/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        account_number: Number(accountNumber),
        country_code: 'JM',
        currency: request.currency,
        environment: env.WIPAY_ENVIRONMENT,
        fee_structure: env.WIPAY_FEE_STRUCTURE,
        // WiPay's slimmer checkout page; it asks for the same details as the full one.
        method: '3co_simple',
        order_id: request.reference,
        origin: BRAND.name,
        response_url: `${env.APP_URL}${WIPAY_RETURN_PATH}`,
        // A string with exactly 2 decimals: WiPay rejects 1500 but accepts "1500.00".
        total: wipayTotal(request.amountCents),
        email: request.customerEmail,
        ...prefillFields(request.customer),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body: unknown = await response.json().catch(() => null);
    const parsed = requestResponse.safeParse(body);
    if (!response.ok || !parsed.success) {
      logger.error({ status: response.status, body }, 'WiPay checkout request failed');
      throw new Error(`WiPay checkout request failed (${response.status})`);
    }
    return { checkoutUrl: parsed.data.url };
  },

  parseWebhook(): WebhookEvent {
    // WiPay results arrive on the return URL (parseReturn). Its webhooks aren't used yet.
    throw badRequest('WiPay results are received on the return URL.', 'unsupported');
  },
};

const returnQuery = z.object({
  status: z.enum(['success', 'failed', 'error']),
  order_id: z.string().min(1).max(191),
  transaction_id: z.string().max(191).optional(),
  hash: z
    .string()
    .regex(/^[0-9a-f]{32}$/i)
    .optional(),
  message: z.string().max(500).optional(),
  reasonDescription: z.string().max(500).optional(),
});

/** The order id WiPay echoes back, so the payment can be looked up before verifying. */
export function wipayReturnReference(query: unknown): string {
  const parsed = returnQuery.safeParse(query);
  if (!parsed.success) throw badRequest('Invalid payment response.', 'invalid_payload');
  return parsed.data.order_id;
}

/**
 * Turns WiPay's browser redirect into a payment event. A success only counts if its hash
 * matches the amount we asked for; anything else is treated as a failed attempt.
 */
export function parseReturn(
  query: unknown,
  expected: { amountCents: number; currency: string },
): WebhookEvent {
  const parsed = returnQuery.safeParse(query);
  if (!parsed.success) throw badRequest('Invalid payment response.', 'invalid_payload');
  const q = parsed.data;
  const base = {
    reference: q.order_id,
    amountCents: expected.amountCents,
    currency: expected.currency,
    payload: q,
  };

  if (q.status === 'success') {
    if (!q.transaction_id || !q.hash) {
      throw badRequest('Invalid payment response.', 'invalid_signature');
    }
    const expectedHash = Buffer.from(
      wipayHash(q.transaction_id, expected.amountCents, credentials().apiKey),
      'hex',
    );
    if (!timingSafeEqual(Buffer.from(q.hash.toLowerCase(), 'hex'), expectedHash)) {
      logger.warn({ orderId: q.order_id }, 'WiPay response hash did not match');
      throw badRequest('Invalid payment response.', 'invalid_signature');
    }
    return { ...base, eventId: q.transaction_id, type: 'payment.succeeded' };
  }

  return {
    ...base,
    // Failed attempts have no hash; one event per attempt is enough to record it.
    eventId: q.transaction_id || `${q.order_id}-${q.status}-${Date.now()}`,
    type: 'payment.failed',
    failureReason: (
      q.message ||
      q.reasonDescription ||
      'The card payment did not go through.'
    ).slice(0, 500),
  };
}
