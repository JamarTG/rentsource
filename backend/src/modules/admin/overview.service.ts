import { and, count, desc, eq, gte, isNotNull, ne, sum } from 'drizzle-orm';
import {
  formatJMD,
  LISTING_STATUSES,
  REPORT_REASON_LABELS,
  type ActivityItem,
  type AdminOverview,
  type ListingStatus,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import {
  enquiries,
  listingReports,
  listings,
  moderationActions,
  orders,
  userModerationActions,
  users,
} from '../../db/schema/index.js';
import { alias } from 'drizzle-orm/mysql-core';
import { countOpenReports } from '../reports/reports.service.js';
import { pendingVerificationCount } from '../verification/verification.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const FEED_SIZE = 20;

const LISTING_VERBS = {
  approve: 'approved',
  reject: 'sent back for changes',
  suspend: 'took down',
  reinstate: 'reinstated',
} as const;

const USER_VERBS = {
  ban: 'banned',
  unban: 'unbanned',
  verify_email: 'confirmed the email of',
} as const;

async function activityFeed(): Promise<ActivityItem[]> {
  const admin = alias(users, 'admin');
  const subject = alias(users, 'subject');

  const [joined, submitted, requests, payments, listingDecisions, userDecisions, reported] =
    await Promise.all([
      db
        .select({ id: users.id, name: users.fullName, at: users.createdAt })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(FEED_SIZE),
      db
        .select({
          id: listings.id,
          title: listings.title,
          at: listings.submittedAt,
          ownerId: users.id,
          ownerName: users.fullName,
        })
        .from(listings)
        .innerJoin(users, eq(users.id, listings.ownerId))
        .where(isNotNull(listings.submittedAt))
        .orderBy(desc(listings.submittedAt))
        .limit(FEED_SIZE),
      db
        .select({
          title: enquiries.listingTitle,
          renterId: enquiries.renterId,
          renterName: enquiries.renterName,
          slug: listings.slug,
          at: enquiries.createdAt,
        })
        .from(enquiries)
        .innerJoin(listings, eq(listings.id, enquiries.listingId))
        .orderBy(desc(enquiries.createdAt))
        .limit(FEED_SIZE),
      db
        .select({
          total: orders.totalCents,
          at: orders.paidAt,
          userId: users.id,
          name: users.fullName,
          title: listings.title,
        })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .innerJoin(listings, eq(listings.id, orders.listingId))
        .where(eq(orders.status, 'paid'))
        .orderBy(desc(orders.paidAt))
        .limit(FEED_SIZE),
      db
        .select({
          action: moderationActions.action,
          at: moderationActions.createdAt,
          adminName: users.fullName,
          title: listings.title,
          slug: listings.slug,
        })
        .from(moderationActions)
        .innerJoin(users, eq(users.id, moderationActions.adminId))
        .innerJoin(listings, eq(listings.id, moderationActions.listingId))
        .orderBy(desc(moderationActions.createdAt))
        .limit(FEED_SIZE),
      db
        .select({
          action: userModerationActions.action,
          at: userModerationActions.createdAt,
          adminName: admin.fullName,
          userId: subject.id,
          userName: subject.fullName,
        })
        .from(userModerationActions)
        .innerJoin(admin, eq(admin.id, userModerationActions.adminId))
        .innerJoin(subject, eq(subject.id, userModerationActions.userId))
        .orderBy(desc(userModerationActions.createdAt))
        .limit(FEED_SIZE),
      db
        .select({
          reason: listingReports.reason,
          at: listingReports.createdAt,
          reporterId: subject.id,
          reporterName: subject.fullName,
          title: listings.title,
        })
        .from(listingReports)
        .innerJoin(subject, eq(subject.id, listingReports.reporterId))
        .innerJoin(listings, eq(listings.id, listingReports.listingId))
        .orderBy(desc(listingReports.createdAt))
        .limit(FEED_SIZE),
    ]);

  const items: ActivityItem[] = [
    ...joined.map((r) => ({
      kind: 'user_joined' as const,
      at: r.at.toISOString(),
      text: `${r.name} joined`,
      userId: r.id,
      link: `/admin/users/${r.id}`,
    })),
    ...submitted.map((r) => ({
      kind: 'listing_submitted' as const,
      at: r.at!.toISOString(),
      text: `${r.ownerName} submitted "${r.title}" for review`,
      userId: r.ownerId,
      link: `/admin/users/${r.ownerId}`,
    })),
    ...requests.map((r) => ({
      kind: 'request_sent' as const,
      at: r.at.toISOString(),
      text: `${r.renterName} sent a request for "${r.title}"`,
      userId: r.renterId,
      link: `/admin/users/${r.renterId}`,
    })),
    ...payments.map((r) => ({
      kind: 'payment_received' as const,
      at: r.at!.toISOString(),
      text: `${r.name} paid ${formatJMD(r.total)} for "${r.title}"`,
      userId: r.userId,
      link: `/admin/users/${r.userId}`,
    })),
    ...listingDecisions.map((r) => ({
      kind: 'listing_moderated' as const,
      at: r.at.toISOString(),
      text: `${r.adminName} ${LISTING_VERBS[r.action]} "${r.title}"`,
      userId: null,
      link: `/listings/${r.slug}`,
    })),
    ...userDecisions.map((r) => ({
      kind: 'user_moderated' as const,
      at: r.at.toISOString(),
      text: `${r.adminName} ${USER_VERBS[r.action]} ${r.userName}`,
      userId: r.userId,
      link: `/admin/users/${r.userId}`,
    })),
  ];
  items.push(
    ...reported.map((r) => ({
      kind: 'listing_reported' as const,
      at: r.at.toISOString(),
      text: `${r.reporterName} reported "${r.title}" (${REPORT_REASON_LABELS[r.reason].toLowerCase()})`,
      userId: r.reporterId,
      link: '/admin/reports',
    })),
  );
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, FEED_SIZE);
}

export async function getOverview(): Promise<AdminOverview> {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY_MS);
  const monthAgo = new Date(now - 30 * DAY_MS);

  const [
    [userTotals],
    [newUsers],
    [banned],
    statusRows,
    [requests],
    [revenue],
    activity,
    openReports,
    pendingVerifications,
  ] = await Promise.all([
    db.select({ n: count() }).from(users).where(ne(users.status, 'deleted')),
    db
      .select({ n: count() })
      .from(users)
      .where(and(gte(users.createdAt, weekAgo), ne(users.status, 'deleted'))),
    db.select({ n: count() }).from(users).where(eq(users.status, 'suspended')),
    db.select({ status: listings.status, n: count() }).from(listings).groupBy(listings.status),
    db.select({ n: count() }).from(enquiries).where(gte(enquiries.createdAt, weekAgo)),
    db
      .select({ total: sum(orders.totalCents) })
      .from(orders)
      .where(and(eq(orders.status, 'paid'), gte(orders.paidAt, monthAgo))),
    activityFeed(),
    countOpenReports(),
    pendingVerificationCount(),
  ]);

  const byStatus = Object.fromEntries(LISTING_STATUSES.map((s) => [s, 0])) as Record<
    ListingStatus,
    number
  >;
  for (const row of statusRows) byStatus[row.status] = row.n;

  return {
    users: { total: userTotals?.n ?? 0, newThisWeek: newUsers?.n ?? 0, banned: banned?.n ?? 0 },
    listings: byStatus,
    requestsThisWeek: requests?.n ?? 0,
    revenueThisMonthCents: Number(revenue?.total ?? 0),
    openReports,
    pendingVerifications,
    activity,
  };
}
