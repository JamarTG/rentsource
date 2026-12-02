import { and, asc, eq, gt, inArray, isNull, max, sql, type SQL } from 'drizzle-orm';
import { PROMOTION_LABELS, type ListingPromotion, type PromotionType } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db, type DbOrTx } from '../../db/client.js';
import {
  listingPromotions,
  listings,
  users,
  type ListingPromotionRow,
  type User,
} from '../../db/schema/index.js';
import { conflict, notFound } from '../../lib/errors.js';
import { isPubliclyVisible, publiclyVisible } from '../listings/listings.public.js';
import { logStaffAction } from '../admin/staff-log.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * SQL that is true when `listings.id` has a promotion of `type` running right now.
 * Used inside public queries, which already require the listing itself to be visible.
 */
export function hasActivePromotion(type: PromotionType, now = new Date()): SQL {
  return sql`EXISTS (
    SELECT 1 FROM ${listingPromotions}
    WHERE ${listingPromotions.listingId} = ${listings.id}
      AND ${listingPromotions.type} = ${type}
      AND ${listingPromotions.startsAt} <= ${now}
      AND ${listingPromotions.endsAt} > ${now}
      AND ${listingPromotions.cancelledAt} IS NULL
  )`;
}

const isRunning = (p: ListingPromotionRow, now: number) =>
  p.cancelledAt === null && p.startsAt.getTime() <= now && p.endsAt.getTime() > now;

/** Current and upcoming (not cancelled, not ended) promotions per listing. */
export async function promotionsByListing(
  listingIds: number[],
): Promise<Map<number, ListingPromotion[]>> {
  const result = new Map<number, ListingPromotion[]>();
  if (listingIds.length === 0) return result;
  const rows = await db
    .select()
    .from(listingPromotions)
    .where(
      and(
        inArray(listingPromotions.listingId, listingIds),
        isNull(listingPromotions.cancelledAt),
        gt(listingPromotions.endsAt, new Date()),
      ),
    )
    .orderBy(asc(listingPromotions.startsAt));
  const now = Date.now();
  for (const row of rows) {
    const list = result.get(row.listingId) ?? [];
    list.push({
      id: row.id,
      type: row.type,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      isActive: isRunning(row, now),
    });
    result.set(row.listingId, list);
  }
  return result;
}

/** The label a card should show: Featured takes precedence over Boost. */
export function activePromotionType(
  promotions: ListingPromotion[] | undefined,
): PromotionType | null {
  if (!promotions) return null;
  if (promotions.some((p) => p.isActive && p.type === 'featured')) return 'featured';
  if (promotions.some((p) => p.isActive && p.type === 'boost')) return 'boost';
  return null;
}

/** Featured promotions currently shown (on visible listings only), for the slot limit. */
async function featuredInUse(now: Date): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COUNT(DISTINCT ${listings.id})` })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(and(publiclyVisible(now), hasActivePromotion('featured', now)));
  return Number(row?.n ?? 0);
}

/**
 * Grants a promotion. If the listing already has one of the same type running or queued,
 * the new period starts when that one ends (so buying twice extends it).
 */
export async function grantPromotion(
  admin: User,
  listingId: number,
  type: PromotionType,
  days: number,
): Promise<ListingPromotion> {
  const [row] = await db
    .select({ listing: listings, ownerStatus: users.status })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(eq(listings.id, listingId))
    .limit(1);
  if (!row) throw notFound('Listing not found.');
  if (!isPubliclyVisible(row.listing, { status: row.ownerStatus })) {
    throw conflict('Only live listings can be promoted.', 'listing_not_live');
  }

  const now = new Date();
  const startsAt = await nextStart(db, listingId, type, now);
  if (
    type === 'featured' &&
    startsAt.getTime() === now.getTime() &&
    !(await featuredSlotFree(now))
  ) {
    throw conflict(
      `All ${env.PROMOTION_FEATURED_SLOTS} Featured spots are taken right now. Try again when one ends, or use Boost.`,
      'no_featured_slots',
    );
  }
  return schedulePromotion(db, listingId, type, days, {
    source: 'admin',
    grantedBy: admin.id,
    startsAt,
  });
}

async function nextStart(
  dbOrTx: DbOrTx,
  listingId: number,
  type: PromotionType,
  now: Date,
): Promise<Date> {
  const [latest] = await dbOrTx
    .select({ end: max(listingPromotions.endsAt) })
    .from(listingPromotions)
    .where(
      and(
        eq(listingPromotions.listingId, listingId),
        eq(listingPromotions.type, type),
        isNull(listingPromotions.cancelledAt),
        gt(listingPromotions.endsAt, now),
      ),
    );
  return latest?.end && latest.end > now ? latest.end : now;
}

export async function featuredSlotFree(now = new Date()): Promise<boolean> {
  return (await featuredInUse(now)) < env.PROMOTION_FEATURED_SLOTS;
}

export async function hasUpcomingPromotion(
  listingId: number,
  type: PromotionType,
): Promise<boolean> {
  const now = new Date();
  return (await nextStart(db, listingId, type, now)).getTime() > now.getTime();
}

export async function schedulePromotion(
  dbOrTx: DbOrTx,
  listingId: number,
  type: PromotionType,
  days: number,
  options: { source: 'admin' | 'purchase'; grantedBy: number | null; startsAt?: Date },
): Promise<ListingPromotion> {
  const now = new Date();
  const startsAt = options.startsAt ?? (await nextStart(dbOrTx, listingId, type, now));
  const endsAt = new Date(startsAt.getTime() + days * DAY_MS);
  const [created] = await dbOrTx
    .insert(listingPromotions)
    .values({
      listingId,
      type,
      startsAt,
      endsAt,
      source: options.source,
      grantedBy: options.grantedBy,
    })
    .$returningId();
  return {
    id: created!.id,
    type,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    isActive: startsAt <= now,
  };
}

/** Ends a promotion now (or cancels it before it starts). */
export async function cancelPromotion(admin: User, promotionId: number): Promise<void> {
  const [promo] = await db
    .select({ type: listingPromotions.type, title: listings.title, slug: listings.slug })
    .from(listingPromotions)
    .innerJoin(listings, eq(listings.id, listingPromotions.listingId))
    .where(eq(listingPromotions.id, promotionId));
  const [result] = await db
    .update(listingPromotions)
    .set({ cancelledAt: new Date() })
    .where(
      and(
        eq(listingPromotions.id, promotionId),
        isNull(listingPromotions.cancelledAt),
        gt(listingPromotions.endsAt, new Date()),
      ),
    );
  if (result.affectedRows === 0) throw notFound('Promotion not found or already ended.');
  if (promo) {
    await logStaffAction(
      db,
      admin,
      'promotion_ended',
      `ended the ${PROMOTION_LABELS[promo.type]} promotion on "${promo.title}"`,
      `/listings/${promo.slug}`,
    );
  }
}
