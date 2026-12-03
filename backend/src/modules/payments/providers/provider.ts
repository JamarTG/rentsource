import type { IncomingHttpHeaders } from 'node:http';

export interface CheckoutRequest {
  reference: string;
  amountCents: number;
  currency: string;
  description: string;
  customerEmail: string;
  /** Prefills the payment page where the provider supports it. Only what we actually know. */
  customer: {
    fullName: string;
    /** As the owner typed it; may be missing. */
    phone: string | null;
    /** The listing's parish slug: where the item is, so only a best guess at their address. */
    parishSlug: string | null;
  };
  returnUrl: string;
}

export interface WebhookEvent {
  eventId: string;
  type: 'payment.succeeded' | 'payment.failed';
  reference: string;
  amountCents: number;
  currency: string;
  failureReason?: string;
  payload: unknown;
}

export interface PaymentProvider {
  readonly name: string;
  /** A simulator that moves no money; never allowed in production. */
  readonly isTestMode: boolean;
  /** The provider's own payment reference format, if it has limits (default: `pay_` + 32 hex). */
  newReference?(): string;
  createCheckout(request: CheckoutRequest): Promise<{ checkoutUrl: string }>;
  parseWebhook(rawBody: Buffer, headers: IncomingHttpHeaders): WebhookEvent;
}
