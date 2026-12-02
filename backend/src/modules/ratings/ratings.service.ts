import {
  and,
  avg,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import {
  jamaicaToday,
  type AdminRating,
  type ListingRatings,
  type RatingReportReason,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import { enquiries, listings, ratings, users, type User } from '../../db/schema/index.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { publicDisplayName } from '../listings/listings.serializer.js';

const PUBLIC_LIMIT = 20;

/** A report staff haven't decided on yet (new, or made after their last decision). */
export const openReport = () =>
  and(
    isNotNull(ratings.reportedAt),
    or(isNull(ratings.reviewedAt), gt(ratings.reportedAt, ratings.reviewedAt)),
  );

/**
 * The proof a renter needs to rate: their own request, the owner responded to it, and the
 * start date has passed. Nobody has to confirm the rental happened.
 */
export function rateable(e: { ownerRespondedAt: Date | null; startDate: string }): boolean {
  return e.ownerRespondedAt !== null && e.startDate <= jamaicaToday();
}

export async function rateRequest(
  renter: User,
  enquiryId: number,
  input: { stars: number; comment: string | null },
): Promise<void> {
  const [enquiry] = await db
    .select()
    .from(enquiries)
    .where(and(eq(enquiries.id, enquiryId), eq(enquiries.renterId, renter.id)));
  if (!enquiry) throw notFound('Request not found.');
  if (!enquiry.ownerRespondedAt) {
    throw badRequest('You can rate this once the owner has replied.', 'owner_not_responded');
  }
  if (enquiry.startDate > jamaicaToday()) {
    throw badRequest('You can rate this from the day the rental starts.', 'not_started');
  }

  await db
    .insert(ratings)
    .values({
      listingId: enquiry.listingId,
      renterId: renter.id,
      ownerId: enquiry.ownerId,
      enquiryId: enquiry.id,
      stars: input.stars,
      comment: input.comment,
    })
    .onDuplicateKeyUpdate({
      set: { stars: input.stars, comment: input.comment, enquiryId: enquiry.id },
    });
}

export async function listingRatings(listingId: number): Promise<ListingRatings> {
  const visible = and(eq(ratings.listingId, listingId), isNull(ratings.hiddenAt));
  const [[summary], rows] = await Promise.all([
    db
      .select({ average: avg(ratings.stars), n: count() })
      .from(ratings)
      .where(visible),
    db
      .select({ rating: ratings, renterName: users.fullName })
      .from(ratings)
      .innerJoin(users, eq(users.id, ratings.renterId))
      .where(visible)
      .orderBy(desc(ratings.createdAt))
      .limit(PUBLIC_LIMIT),
  ]);
  const n = summary?.n ?? 0;
  return {
    average: n ? Math.round(Number(summary!.average) * 10) / 10 : null,
    count: n,
    items: rows.map(({ rating: r, renterName }) => ({
      id: r.id,
      stars: r.stars,
      comment: r.comment,
      renterName: publicDisplayName(renterName),
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** The renter's rating per listing, for their "My requests" page. */
export async function renterRatings(
  renterId: number,
  listingIds: number[],
): Promise<Map<number, { stars: number; comment: string | null }>> {
  if (listingIds.length === 0) return new Map();
  const rows = await db
    .select({ listingId: ratings.listingId, stars: ratings.stars, comment: ratings.comment })
    .from(ratings)
    .where(and(eq(ratings.renterId, renterId), inArray(ratings.listingId, listingIds)));
  return new Map(rows.map((r) => [r.listingId, { stars: r.stars, comment: r.comment }]));
}

export async function reportRating(
  reporter: User,
  ratingId: number,
  reason: RatingReportReason,
  details: string | null,
): Promise<{ alreadyReported: boolean }> {
  const [rating] = await db
    .select()
    .from(ratings)
    .where(and(eq(ratings.id, ratingId), isNull(ratings.hiddenAt)));
  if (!rating) throw notFound('Rating not found.');
  if (rating.renterId === reporter.id) {
    throw badRequest("You can't report your own rating.", 'own_rating');
  }
  const [open] = await db
    .select({ id: ratings.id })
    .from(ratings)
    .where(and(eq(ratings.id, ratingId), openReport()));
  if (open) return { alreadyReported: true };
  await db
    .update(ratings)
    .set({
      reportReason: reason,
      reportDetails: details,
      reportedBy: reporter.id,
      reportedAt: new Date(),
    })
    .where(eq(ratings.id, ratingId));
  return { alreadyReported: false };
}

// ---------------------------------------------------------------- Staff

async function adminRatings(where: ReturnType<typeof and>, limit = 200): Promise<AdminRating[]> {
  const renter = alias(users, 'renter');
  const owner = alias(users, 'owner');
  const reporter = alias(users, 'reporter');
  const rows = await db
    .select({
      rating: ratings,
      listing: { id: listings.id, slug: listings.slug, title: listings.title },
      renterName: renter.fullName,
      ownerName: owner.fullName,
      reporterName: reporter.fullName,
      request: {
        id: enquiries.id,
        startDate: enquiries.startDate,
        endDate: enquiries.endDate,
      },
    })
    .from(ratings)
    .innerJoin(listings, eq(listings.id, ratings.listingId))
    .innerJoin(renter, eq(renter.id, ratings.renterId))
    .innerJoin(owner, eq(owner.id, ratings.ownerId))
    .leftJoin(reporter, eq(reporter.id, ratings.reportedBy))
    .leftJoin(enquiries, eq(enquiries.id, ratings.enquiryId))
    .where(where)
    .orderBy(desc(sql`COALESCE(${ratings.reportedAt}, ${ratings.createdAt})`))
    .limit(limit);

  return rows.map((r) => ({
    id: r.rating.id,
    stars: r.rating.stars,
    comment: r.rating.comment,
    createdAt: r.rating.createdAt.toISOString(),
    hidden: r.rating.hiddenAt !== null,
    listing: r.listing,
    renter: { id: r.rating.renterId, fullName: r.renterName },
    owner: { id: r.rating.ownerId, fullName: r.ownerName },
    request: r.request?.id ? r.request : null,
    report:
      r.rating.reportedAt && r.rating.reportReason
        ? {
            reason: r.rating.reportReason,
            details: r.rating.reportDetails,
            by: { id: r.rating.reportedBy ?? 0, fullName: r.reporterName ?? 'Deleted user' },
            at: r.rating.reportedAt.toISOString(),
          }
        : null,
    reviewedAt: r.rating.reviewedAt?.toISOString() ?? null,
  }));
}

/** `open`: reported and waiting for staff. `reviewed`: staff kept or hid it. */
export function listReportedRatings(status: 'open' | 'reviewed'): Promise<AdminRating[]> {
  return adminRatings(
    status === 'open'
      ? openReport()
      : and(isNotNull(ratings.reviewedAt), lte(ratings.reportedAt, ratings.reviewedAt)),
  );
}

export function ratingsGivenBy(userId: number): Promise<AdminRating[]> {
  return adminRatings(and(eq(ratings.renterId, userId)), 50);
}

export function ratingsReceivedBy(userId: number): Promise<AdminRating[]> {
  return adminRatings(and(eq(ratings.ownerId, userId)), 50);
}

export async function countOpenRatingReports(): Promise<number> {
  const [row] = await db.select({ n: count() }).from(ratings).where(openReport());
  return row?.n ?? 0;
}

/** Staff decision on a rating: hide it from the listing, or keep (and show) it. */
export async function reviewRating(admin: User, ratingId: number, hide: boolean): Promise<void> {
  const [result] = await db
    .update(ratings)
    .set({ hiddenAt: hide ? new Date() : null, reviewedAt: new Date(), reviewedBy: admin.id })
    .where(eq(ratings.id, ratingId));
  if (result.affectedRows === 0) throw notFound('Rating not found.');
}
