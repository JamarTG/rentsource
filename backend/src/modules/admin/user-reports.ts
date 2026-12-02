import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import {
  CONVERSATION_REPORT_REASON_LABELS,
  RATING_REPORT_REASON_LABELS,
  REPORT_REASON_LABELS,
  type AdminUserReport,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import {
  conversationReports,
  listingReports,
  listings,
  ratings,
  users,
} from '../../db/schema/index.js';

const LIMIT = 50;

const listingStatus = (resolution: 'dismissed' | 'removed' | null) =>
  resolution === 'removed' ? 'actioned' : (resolution ?? 'open');

const ratingStatus = (r: {
  reportedAt: Date | null;
  reviewedAt: Date | null;
  hiddenAt: Date | null;
}) =>
  !r.reviewedAt || (r.reportedAt && r.reportedAt > r.reviewedAt)
    ? 'open'
    : r.hiddenAt
      ? 'actioned'
      : 'dismissed';

const reportsLink = (kind: string, status: string) => {
  const params = new URLSearchParams();
  if (kind !== 'listings') params.set('kind', kind);
  if (status !== 'open') params.set('status', kind === 'ratings' ? 'reviewed' : 'resolved');
  const query = params.toString();
  return `/admin/reports${query ? `?${query}` : ''}`;
};

/**
 * Every report a user filed, and every report about them (their listings, their chats, their
 * ratings), so staff can see the whole picture from one page.
 */
export async function reportsForUser(
  userId: number,
): Promise<{ filed: AdminUserReport[]; against: AdminUserReport[] }> {
  const other = alias(users, 'other');

  const [listingFiled, listingAgainst, chatFiled, chatAgainst, ratingFiled, ratingAgainst] =
    await Promise.all([
      db
        .select({
          r: listingReports,
          title: listings.title,
          otherId: other.id,
          otherName: other.fullName,
        })
        .from(listingReports)
        .innerJoin(listings, eq(listings.id, listingReports.listingId))
        .innerJoin(other, eq(other.id, listings.ownerId))
        .where(eq(listingReports.reporterId, userId))
        .orderBy(desc(listingReports.createdAt))
        .limit(LIMIT),
      db
        .select({
          r: listingReports,
          title: listings.title,
          otherId: other.id,
          otherName: other.fullName,
        })
        .from(listingReports)
        .innerJoin(listings, eq(listings.id, listingReports.listingId))
        .innerJoin(other, eq(other.id, listingReports.reporterId))
        .where(eq(listings.ownerId, userId))
        .orderBy(desc(listingReports.createdAt))
        .limit(LIMIT),
      db
        .select({ r: conversationReports, otherId: other.id, otherName: other.fullName })
        .from(conversationReports)
        .innerJoin(other, eq(other.id, conversationReports.reportedUserId))
        .where(eq(conversationReports.reporterId, userId))
        .orderBy(desc(conversationReports.createdAt))
        .limit(LIMIT),
      db
        .select({ r: conversationReports, otherId: other.id, otherName: other.fullName })
        .from(conversationReports)
        .innerJoin(other, eq(other.id, conversationReports.reporterId))
        .where(eq(conversationReports.reportedUserId, userId))
        .orderBy(desc(conversationReports.createdAt))
        .limit(LIMIT),
      db
        .select({ r: ratings, title: listings.title, otherId: other.id, otherName: other.fullName })
        .from(ratings)
        .innerJoin(listings, eq(listings.id, ratings.listingId))
        .innerJoin(other, eq(other.id, ratings.renterId))
        .where(and(eq(ratings.reportedBy, userId), isNotNull(ratings.reportedAt)))
        .orderBy(desc(ratings.reportedAt))
        .limit(LIMIT),
      db
        .select({ r: ratings, title: listings.title, otherId: other.id, otherName: other.fullName })
        .from(ratings)
        .innerJoin(listings, eq(listings.id, ratings.listingId))
        .innerJoin(other, eq(other.id, ratings.reportedBy))
        .where(and(eq(ratings.renterId, userId), isNotNull(ratings.reportedAt)))
        .orderBy(desc(ratings.reportedAt))
        .limit(LIMIT),
    ]);

  const fromListing = (row: (typeof listingFiled)[number]): AdminUserReport => {
    const status = listingStatus(row.r.resolution);
    return {
      kind: 'listing',
      reason: REPORT_REASON_LABELS[row.r.reason],
      details: row.r.details,
      createdAt: row.r.createdAt.toISOString(),
      otherParty: { id: row.otherId, fullName: row.otherName },
      subject: row.title,
      status,
      link: reportsLink('listings', status),
    };
  };
  const fromChat = (row: (typeof chatFiled)[number]): AdminUserReport => {
    const status = row.r.resolution ?? 'open';
    return {
      kind: 'conversation',
      reason: CONVERSATION_REPORT_REASON_LABELS[row.r.reason],
      details: row.r.details,
      createdAt: row.r.createdAt.toISOString(),
      otherParty: { id: row.otherId, fullName: row.otherName },
      subject: row.r.subject,
      status,
      link: reportsLink('conversations', status),
    };
  };
  const fromRating = (row: (typeof ratingFiled)[number]): AdminUserReport => {
    const status = ratingStatus(row.r);
    return {
      kind: 'rating',
      reason: row.r.reportReason ? RATING_REPORT_REASON_LABELS[row.r.reportReason] : 'Reported',
      details: row.r.reportDetails,
      createdAt: row.r.reportedAt!.toISOString(),
      otherParty: { id: row.otherId, fullName: row.otherName },
      subject: `${row.r.stars}★ rating of "${row.title}"`,
      status,
      link: reportsLink('ratings', status),
    };
  };

  const newestFirst = (a: AdminUserReport, b: AdminUserReport) =>
    b.createdAt.localeCompare(a.createdAt);
  return {
    filed: [
      ...listingFiled.map(fromListing),
      ...chatFiled.map(fromChat),
      ...ratingFiled.map(fromRating),
    ].sort(newestFirst),
    against: [
      ...listingAgainst.map(fromListing),
      ...chatAgainst.map(fromChat),
      ...ratingAgainst.map(fromRating),
    ].sort(newestFirst),
  };
}
