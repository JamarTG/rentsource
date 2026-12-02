import { and, count, desc, eq, inArray, like, max, ne, or, sql, type SQL } from 'drizzle-orm';
import type {
  AdminUserDetail,
  AdminUserRequest,
  AdminUserSummary,
  Paginated,
  UserStatus,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import {
  enquiries,
  listings,
  orders,
  ratings,
  sessions,
  userModerationActions,
  users,
  type User,
} from '../../db/schema/index.js';
import { conflict, notFound } from '../../lib/errors.js';
import { photosByListing } from '../listings/photos.queries.js';
import { toPhoto } from '../listings/listings.serializer.js';
import { ownerResponse } from '../enquiries/response.js';
import { ratingsGivenBy, ratingsReceivedBy } from '../ratings/ratings.service.js';
import { reportsForUser } from './user-reports.js';

const PAGE_SIZE = 25;

async function countsFor(userIds: number[]) {
  const empty = { listingCount: 0, liveListingCount: 0, requestsSent: 0, requestsReceived: 0 };
  const result = new Map<number, typeof empty & { lastSignInAt: Date | null }>();
  if (userIds.length === 0) return result;
  for (const id of userIds) result.set(id, { ...empty, lastSignInAt: null });

  const [listingRows, sentRows, receivedRows, sessionRows] = await Promise.all([
    db
      .select({
        userId: listings.ownerId,
        total: count(),
        live: sql<number>`SUM(${listings.status} = 'active')`,
      })
      .from(listings)
      .where(inArray(listings.ownerId, userIds))
      .groupBy(listings.ownerId),
    db
      .select({ userId: enquiries.renterId, total: count() })
      .from(enquiries)
      .where(inArray(enquiries.renterId, userIds))
      .groupBy(enquiries.renterId),
    db
      .select({ userId: enquiries.ownerId, total: count() })
      .from(enquiries)
      .where(inArray(enquiries.ownerId, userIds))
      .groupBy(enquiries.ownerId),
    db
      .select({ userId: sessions.userId, last: max(sessions.createdAt) })
      .from(sessions)
      .where(inArray(sessions.userId, userIds))
      .groupBy(sessions.userId),
  ]);
  for (const r of listingRows) {
    const c = result.get(r.userId)!;
    c.listingCount = r.total;
    c.liveListingCount = Number(r.live ?? 0);
  }
  for (const r of sentRows) result.get(r.userId)!.requestsSent = r.total;
  for (const r of receivedRows) result.get(r.userId)!.requestsReceived = r.total;
  for (const r of sessionRows) result.get(r.userId)!.lastSignInAt = r.last;
  return result;
}

function toSummary(
  user: User,
  counts: Awaited<ReturnType<typeof countsFor>> extends Map<number, infer C> ? C : never,
): AdminUserSummary {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt.toISOString(),
    lastSignInAt: counts.lastSignInAt?.toISOString() ?? null,
    listingCount: counts.listingCount,
    liveListingCount: counts.liveListingCount,
    requestsSent: counts.requestsSent,
    requestsReceived: counts.requestsReceived,
    suspendedAt: user.suspendedAt?.toISOString() ?? null,
    suspensionReason: user.suspensionReason,
  };
}

export async function listUsers(query: {
  q?: string;
  status?: UserStatus;
  page: number;
}): Promise<Paginated<AdminUserSummary>> {
  const filters: (SQL | undefined)[] = [];
  if (query.q) {
    const term = `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    filters.push(or(like(users.fullName, term), like(users.email, term), like(users.phone, term)));
  }
  // Deleted accounts only show when asked for: they're kept for payment records, not people.
  filters.push(query.status ? eq(users.status, query.status) : ne(users.status, 'deleted'));
  const where = and(...filters);

  const [totals] = await db.select({ total: count() }).from(users).where(where);
  const total = totals?.total ?? 0;
  const rows = await db
    .select()
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(PAGE_SIZE)
    .offset((query.page - 1) * PAGE_SIZE);
  const counts = await countsFor(rows.map((u) => u.id));
  return {
    items: rows.map((u) => toSummary(u, counts.get(u.id)!)),
    page: query.page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

async function findUser(userId: number): Promise<User> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw notFound('User not found.');
  return user;
}

export async function getUserDetail(userId: number): Promise<AdminUserDetail> {
  const user = await findUser(userId);
  const counts = (await countsFor([user.id])).get(user.id)!;

  const [listingRows, sent, received, orderRows, history] = await Promise.all([
    db
      .select({
        id: listings.id,
        slug: listings.slug,
        title: listings.title,
        status: listings.status,
        createdAt: listings.createdAt,
      })
      .from(listings)
      .where(eq(listings.ownerId, user.id))
      .orderBy(desc(listings.createdAt))
      .limit(100),
    db
      .select({
        enquiry: enquiries,
        slug: listings.slug,
        ownerName: users.fullName,
        ratingStars: ratings.stars,
      })
      .from(enquiries)
      .innerJoin(listings, eq(listings.id, enquiries.listingId))
      .innerJoin(users, eq(users.id, enquiries.ownerId))
      .leftJoin(ratings, eq(ratings.enquiryId, enquiries.id))
      .where(eq(enquiries.renterId, user.id))
      .orderBy(desc(enquiries.createdAt))
      .limit(50),
    db
      .select({ enquiry: enquiries, slug: listings.slug, ratingStars: ratings.stars })
      .from(enquiries)
      .innerJoin(listings, eq(listings.id, enquiries.listingId))
      .leftJoin(ratings, eq(ratings.enquiryId, enquiries.id))
      .where(eq(enquiries.ownerId, user.id))
      .orderBy(desc(enquiries.createdAt))
      .limit(50),
    db
      .select({ order: orders, listingTitle: listings.title })
      .from(orders)
      .innerJoin(listings, eq(listings.id, orders.listingId))
      .where(eq(orders.userId, user.id))
      .orderBy(desc(orders.createdAt))
      .limit(50),
    db
      .select({ action: userModerationActions, adminName: users.fullName })
      .from(userModerationActions)
      .innerJoin(users, eq(users.id, userModerationActions.adminId))
      .where(eq(userModerationActions.userId, user.id))
      .orderBy(desc(userModerationActions.createdAt))
      .limit(50),
  ]);

  const [photos, response, ratingsGiven, ratingsReceived, reports] = await Promise.all([
    photosByListing(listingRows.map((l) => l.id)),
    ownerResponse(user.id),
    ratingsGivenBy(user.id),
    ratingsReceivedBy(user.id),
    reportsForUser(user.id),
  ]);
  const request = (
    e: typeof enquiries.$inferSelect,
    slug: string,
    otherPartyId: number,
    otherPartyName: string,
    ratingStars: number | null,
  ): AdminUserRequest => ({
    id: e.id,
    listing: { slug, title: e.listingTitle },
    otherParty: { id: otherPartyId, name: otherPartyName },
    otherPartyName,
    status: e.status,
    ownerRespondedAt: e.ownerRespondedAt?.toISOString() ?? null,
    ratingStars,
    startDate: e.startDate,
    endDate: e.endDate,
    createdAt: e.createdAt.toISOString(),
  });

  return {
    ...toSummary(user, counts),
    listings: listingRows.map((l) => {
      const first = photos.get(l.id)?.[0];
      return {
        ...l,
        thumbUrl: first ? toPhoto(first).thumbUrl : null,
        createdAt: l.createdAt.toISOString(),
      };
    }),
    requestsSentList: sent.map((r) =>
      request(r.enquiry, r.slug, r.enquiry.ownerId, r.ownerName, r.ratingStars),
    ),
    requestsReceivedList: received.map((r) =>
      request(r.enquiry, r.slug, r.enquiry.renterId, r.enquiry.renterName, r.ratingStars),
    ),
    orders: orderRows.map((r) => ({
      id: r.order.id,
      status: r.order.status,
      totalCents: r.order.totalCents,
      listingTitle: r.listingTitle,
      createdAt: r.order.createdAt.toISOString(),
    })),
    history: history.map((h) => ({
      type: h.action.action,
      reason: h.action.reason,
      adminName: h.adminName,
      createdAt: h.action.createdAt.toISOString(),
    })),
    response,
    ratingsGiven,
    ratingsReceived,
    reportsFiled: reports.filed,
    reportsAgainst: reports.against,
  };
}

export async function banUser(admin: User, userId: number, reason: string): Promise<void> {
  const user = await findUser(userId);
  if (user.id === admin.id) throw conflict("You can't ban yourself.", 'cannot_ban_self');
  if (user.role === 'admin') throw conflict("Admins can't be banned.", 'cannot_ban_admin');
  if (user.status === 'suspended') throw conflict('This user is already banned.', 'already_banned');

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ status: 'suspended', suspendedAt: new Date(), suspensionReason: reason })
      .where(eq(users.id, user.id));
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx
      .insert(userModerationActions)
      .values({ userId: user.id, adminId: admin.id, action: 'ban', reason });
  });
}

export async function unbanUser(admin: User, userId: number): Promise<void> {
  const user = await findUser(userId);
  if (user.status !== 'suspended') throw conflict('This user is not banned.', 'not_banned');
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ status: 'active', suspendedAt: null, suspensionReason: null })
      .where(eq(users.id, user.id));
    await tx
      .insert(userModerationActions)
      .values({ userId: user.id, adminId: admin.id, action: 'unban' });
  });
}

export async function confirmUserEmail(admin: User, userId: number): Promise<void> {
  const user = await findUser(userId);
  if (user.emailVerifiedAt) return;
  await db.transaction(async (tx) => {
    await tx.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, user.id));
    await tx
      .insert(userModerationActions)
      .values({ userId: user.id, adminId: admin.id, action: 'verify_email' });
  });
}
