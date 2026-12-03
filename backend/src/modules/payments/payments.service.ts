import { randomBytes } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import {
  LISTING_PACKAGE_KINDS,
  BRAND,
  type CheckoutResult,
  type ListingStatus,
  type Order,
  type PackageKind,
  type TestCheckout,
} from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db, isDuplicateKeyError, type DbOrTx } from '../../db/client.js';
import {
  listingPackages,
  listings,
  orderItems,
  orders,
  ownerContactSettings,
  parishes,
  paymentEvents,
  payments,
  users,
  type OrderRow,
  type User,
} from '../../db/schema/index.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { paymentReceiptTemplate } from '../../lib/email/templates/payments.js';
import { badRequest, conflict, HttpError, notFound } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import {
  featuredSlotFree,
  hasUpcomingPromotion,
  schedulePromotion,
} from '../promotions/promotions.service.js';
import { activeProvider, providerByName } from './providers/index.js';
import { simulateTestWebhook } from './providers/test.provider.js';
import type { WebhookEvent } from './providers/provider.js';
import { parseReturn, wipayReturnReference } from './providers/wipay.provider.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PURCHASABLE: ListingStatus[] = ['pending_payment', 'active', 'paused', 'expired'];
const NEEDS_LISTING_PERIOD: ListingStatus[] = ['pending_payment', 'expired'];

function paymentsUnavailable() {
  return new HttpError(503, 'payments_unavailable', 'Online payments are not available right now.');
}

export async function createCheckout(
  owner: User,
  listingId: number,
  packageIds: number[],
): Promise<CheckoutResult> {
  const provider = activeProvider();
  if (!provider) throw paymentsUnavailable();

  const [listing] = await db
    .select()
    .from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, owner.id)));
  if (!listing) throw notFound('Listing not found.');
  if (!PURCHASABLE.includes(listing.status)) {
    throw conflict('Packages can only be bought for approved listings.', 'invalid_status');
  }

  const ids = [...new Set(packageIds)];
  const chosen = await db
    .select()
    .from(listingPackages)
    .where(and(inArray(listingPackages.id, ids), eq(listingPackages.isActive, true)));
  if (chosen.length !== ids.length) {
    throw badRequest(
      'One of those packages is no longer available. Refresh and try again.',
      'package_unavailable',
    );
  }
  if (chosen.some((p) => !(LISTING_PACKAGE_KINDS as readonly string[]).includes(p.kind))) {
    throw badRequest('That package isn’t for listings.', 'package_unavailable');
  }
  const kinds = new Set<PackageKind>(chosen.map((p) => p.kind));
  if (kinds.size !== chosen.length) {
    throw badRequest('Choose at most one package of each type.', 'duplicate_kind');
  }
  if (NEEDS_LISTING_PERIOD.includes(listing.status) && !kinds.has('listing')) {
    throw badRequest('Choose a listing period to publish this listing.', 'listing_period_required');
  }
  if (
    kinds.has('featured') &&
    !(await hasUpcomingPromotion(listing.id, 'featured')) &&
    !(await featuredSlotFree())
  ) {
    throw conflict(
      `All ${env.PROMOTION_FEATURED_SLOTS} Featured spots are taken right now. Try again when one ends, or choose Boost.`,
      'no_featured_slots',
    );
  }

  const totalCents = chosen.reduce((sum, p) => sum + p.priceCents, 0);
  const reference = provider.newReference?.() ?? `pay_${randomBytes(16).toString('hex')}`;

  const { orderId, paymentId } = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({ userId: owner.id, listingId: listing.id, totalCents, currency: 'JMD' })
      .$returningId();
    await tx.insert(orderItems).values(
      chosen.map((p) => ({
        orderId: order!.id,
        packageId: p.id,
        kind: p.kind,
        name: p.name,
        durationDays: p.durationDays,
        priceCents: p.priceCents,
      })),
    );
    const [payment] = await tx
      .insert(payments)
      .values({
        orderId: order!.id,
        provider: provider.name,
        providerReference: reference,
        amountCents: totalCents,
        currency: 'JMD',
      })
      .$returningId();
    return { orderId: order!.id, paymentId: payment!.id };
  });

  const [[parish], [contact]] = await Promise.all([
    db.select({ slug: parishes.slug }).from(parishes).where(eq(parishes.id, listing.parishId)),
    db
      .select({ phoneNumber: ownerContactSettings.phoneNumber })
      .from(ownerContactSettings)
      .where(eq(ownerContactSettings.userId, owner.id)),
  ]);

  try {
    const { checkoutUrl } = await provider.createCheckout({
      reference,
      amountCents: totalCents,
      currency: 'JMD',
      description: `${BRAND.name}: ${listing.title}`,
      customerEmail: owner.email,
      customer: {
        fullName: owner.fullName,
        phone: owner.phone ?? contact?.phoneNumber ?? null,
        parishSlug: parish?.slug ?? null,
      },
      returnUrl: `${env.APP_URL}/checkout/orders/${orderId}`,
    });
    await db.update(payments).set({ checkoutUrl }).where(eq(payments.id, paymentId));
    return { orderId, checkoutUrl };
  } catch (error) {
    logger.error({ err: error, orderId }, 'Payment provider checkout failed');
    await db.transaction(async (tx) => {
      await tx
        .update(payments)
        .set({ status: 'cancelled', failureReason: 'Checkout could not be started.' })
        .where(eq(payments.id, paymentId));
      await tx.update(orders).set({ status: 'cancelled' }).where(eq(orders.id, orderId));
    });
    throw paymentsUnavailable();
  }
}

async function toOrders(rows: OrderRow[]): Promise<Order[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((o) => o.id);
  const [items, listingRows, paymentRows] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, ids))
      .orderBy(asc(orderItems.id)),
    db
      .select({
        id: listings.id,
        title: listings.title,
        slug: listings.slug,
        status: listings.status,
        expiresAt: listings.expiresAt,
      })
      .from(listings)
      .where(inArray(listings.id, [...new Set(rows.map((o) => o.listingId))])),
    db.select().from(payments).where(inArray(payments.orderId, ids)).orderBy(asc(payments.id)),
  ]);
  return rows.map((o) => {
    const listing = listingRows.find((l) => l.id === o.listingId)!;
    const payment = paymentRows.filter((p) => p.orderId === o.id).at(-1);
    return {
      id: o.id,
      status: o.status,
      totalCents: o.totalCents,
      currency: o.currency,
      createdAt: o.createdAt.toISOString(),
      paidAt: o.paidAt?.toISOString() ?? null,
      fulfilledAt: o.fulfilledAt?.toISOString() ?? null,
      listing: { ...listing, expiresAt: listing.expiresAt?.toISOString() ?? null },
      items: items
        .filter((i) => i.orderId === o.id)
        .map((i) => ({
          kind: i.kind,
          name: i.name,
          durationDays: i.durationDays,
          priceCents: i.priceCents,
        })),
      paymentStatus: payment?.status ?? null,
    };
  });
}

export async function getOwnOrder(owner: User, orderId: number): Promise<Order> {
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, owner.id)));
  if (rows.length === 0) throw notFound('Order not found.');
  return (await toOrders(rows))[0]!;
}

export async function listOwnOrders(owner: User): Promise<Order[]> {
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.userId, owner.id), inArray(orders.status, ['paid', 'pending'])))
    .orderBy(desc(orders.createdAt))
    .limit(50);
  return toOrders(rows);
}

export async function handleWebhook(
  providerName: string,
  rawBody: Buffer,
  headers: IncomingHttpHeaders,
): Promise<{ duplicate: boolean }> {
  const provider = providerByName(providerName);
  if (!provider) throw notFound('Unknown payment provider.');
  return applyPaymentEvent(provider.name, provider.parseWebhook(rawBody, headers));
}

/**
 * WiPay sends the owner's browser back here after checkout. Verifies the result, applies it
 * like a webhook, and returns where to send the owner next (their order page).
 */
export async function handleWipayReturn(query: unknown): Promise<{ orderId: number | null }> {
  if (!providerByName('wipay')) throw notFound('Unknown payment provider.');
  const reference = wipayReturnReference(query);
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.provider, 'wipay'), eq(payments.providerReference, reference)));
  if (!payment) {
    logger.warn({ reference }, 'WiPay response for unknown payment');
    return { orderId: null };
  }
  try {
    await applyPaymentEvent('wipay', parseReturn(query, payment));
  } catch (error) {
    // e.g. a hash that doesn't match: the order stays unpaid and the owner sees that.
    logger.warn({ err: error, orderId: payment.orderId }, 'WiPay response rejected');
  }
  return { orderId: payment.orderId };
}

/**
 * Records a provider's payment result once (events are de-duplicated by their id) and, for a
 * success that matches the order, marks it paid and fulfils it.
 */
async function applyPaymentEvent(
  providerName: string,
  event: WebhookEvent,
): Promise<{ duplicate: boolean }> {
  const provider = { name: providerName };
  let receipt: { orderId: number } | null = null;
  try {
    await db.transaction(async (tx) => {
      const [stored] = await tx
        .insert(paymentEvents)
        .values({
          provider: provider.name,
          providerEventId: event.eventId,
          type: event.type,
          payload: event.payload,
        })
        .$returningId();
      const eventId = stored!.id;

      const [payment] = await tx
        .select()
        .from(payments)
        .where(
          and(
            eq(payments.provider, provider.name),
            eq(payments.providerReference, event.reference),
          ),
        )
        .for('update');
      const markProcessed = (paymentId: number | null) =>
        tx
          .update(paymentEvents)
          .set({ paymentId, processedAt: new Date() })
          .where(eq(paymentEvents.id, eventId));

      if (!payment) {
        logger.warn(
          { provider: provider.name, reference: event.reference },
          'Webhook for unknown payment',
        );
        await markProcessed(null);
        return;
      }
      if (payment.status !== 'pending') {
        await markProcessed(payment.id);
        return;
      }

      const now = new Date();
      if (event.type === 'payment.failed') {
        await tx
          .update(payments)
          .set({
            status: 'failed',
            failureReason: event.failureReason ?? 'Payment was declined.',
            completedAt: now,
          })
          .where(eq(payments.id, payment.id));
        await tx
          .update(orders)
          .set({ status: 'failed' })
          .where(and(eq(orders.id, payment.orderId), eq(orders.status, 'pending')));
        await markProcessed(payment.id);
        return;
      }

      if (event.amountCents !== payment.amountCents || event.currency !== payment.currency) {
        logger.error(
          { paymentId: payment.id, expected: payment.amountCents, got: event.amountCents },
          'Payment amount mismatch',
        );
        await tx
          .update(payments)
          .set({
            status: 'failed',
            failureReason: 'Amount did not match the order.',
            completedAt: now,
          })
          .where(eq(payments.id, payment.id));
        await tx.update(orders).set({ status: 'failed' }).where(eq(orders.id, payment.orderId));
        await markProcessed(payment.id);
        return;
      }

      await tx
        .update(payments)
        .set({ status: 'succeeded', completedAt: now })
        .where(eq(payments.id, payment.id));
      await tx
        .update(orders)
        .set({ status: 'paid', paidAt: now })
        .where(eq(orders.id, payment.orderId));
      await fulfilOrder(tx, payment.orderId, now);
      await markProcessed(payment.id);
      receipt = { orderId: payment.orderId };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) return { duplicate: true };
    throw error;
  }

  if (receipt) {
    await queueReceipt((receipt as { orderId: number }).orderId).catch((error) =>
      logger.error({ err: error }, 'Failed to queue payment receipt'),
    );
  }
  return { duplicate: false };
}

async function fulfilOrder(tx: DbOrTx, orderId: number, now: Date): Promise<void> {
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
  const [listing] = await tx
    .select()
    .from(listings)
    .where(eq(listings.id, order!.listingId))
    .for('update');
  if (!listing || !PURCHASABLE.includes(listing.status)) {
    logger.error(
      { orderId, listingId: order!.listingId, status: listing?.status },
      'Paid order needs manual attention',
    );
    return;
  }
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));

  const period = items.find((i) => i.kind === 'listing');
  if (period) {
    const running =
      (listing.status === 'active' || listing.status === 'paused') &&
      listing.expiresAt &&
      listing.expiresAt > now;
    const base = running ? listing.expiresAt! : now;
    await tx
      .update(listings)
      .set({
        status: listing.status === 'paused' ? 'paused' : 'active',
        activatedAt: listing.activatedAt ?? now,
        expiresAt: new Date(base.getTime() + period.durationDays * DAY_MS),
        expiryReminderSentAt: null,
      })
      .where(eq(listings.id, listing.id));
  }

  for (const item of items) {
    // Listing orders only ever hold listing kinds (checked at checkout); skip anything else.
    if (item.kind !== 'featured' && item.kind !== 'boost') continue;
    await schedulePromotion(tx, listing.id, item.kind, item.durationDays, {
      source: 'purchase',
      grantedBy: null,
    });
  }

  await tx.update(orders).set({ fulfilledAt: now }).where(eq(orders.id, orderId));
}

async function queueReceipt(orderId: number): Promise<void> {
  const [row] = await db
    .select({ order: orders, email: users.email, fullName: users.fullName })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(eq(orders.id, orderId));
  if (!row) return;
  const [order] = await toOrders([row.order]);
  await queueEmail(
    db,
    row.email,
    'payment_receipt',
    paymentReceiptTemplate({
      name: row.fullName.split(' ')[0] ?? row.fullName,
      order: order!,
      listingUrl: `${env.APP_URL}/listings/${order!.listing.slug}`,
      manageUrl: `${env.APP_URL}/my/listings/${order!.listing.id}/edit`,
    }),
  );
  kickOutbox();
}

async function ownTestPayment(owner: User, reference: string) {
  const provider = activeProvider();
  if (!provider?.isTestMode) throw notFound();
  const [row] = await db
    .select({ payment: payments, order: orders })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(
      and(
        eq(payments.provider, provider.name),
        eq(payments.providerReference, reference),
        eq(orders.userId, owner.id),
      ),
    );
  if (!row) throw notFound('Payment not found.');
  return row;
}

export async function getTestCheckout(owner: User, reference: string): Promise<TestCheckout> {
  const { payment, order } = await ownTestPayment(owner, reference);
  return {
    reference,
    amountCents: payment.amountCents,
    currency: payment.currency,
    status: payment.status,
    order: (await toOrders([order]))[0]!,
  };
}

export async function completeTestPayment(
  owner: User,
  reference: string,
  outcome: 'success' | 'decline',
): Promise<{ orderId: number }> {
  const { payment } = await ownTestPayment(owner, reference);
  if (payment.status !== 'pending')
    throw conflict('This payment has already been completed.', 'payment_completed');
  const { body, headers } = simulateTestWebhook(outcome, {
    reference: payment.providerReference,
    amountCents: payment.amountCents,
    currency: payment.currency,
  });
  await handleWebhook('test', body, headers);
  return { orderId: payment.orderId };
}
