import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { REPORTS_TO_HIDE, type ListingReportGroup, type ReportReason } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db, isDuplicateKeyError } from '../../db/client.js';
import { listingReports, listings, users, type User } from '../../db/schema/index.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { listingSuspendedTemplate } from '../../lib/email/templates/listings.js';
import { photosByListing } from '../listings/photos.queries.js';
import { publiclyVisible } from '../listings/listings.public.js';
import { toPhoto } from '../listings/listings.serializer.js';
import { reinstateListing, suspendListing } from '../admin/moderation.service.js';

export const HIDDEN_BY_REPORTS_REASON =
  'Hidden while we look into reports from other users. We will email you when we have reviewed it.';

export async function reportListing(
  reporter: User,
  slug: string,
  reason: ReportReason,
  details: string | null,
): Promise<{ alreadyReported: boolean }> {
  const [row] = await db
    .select({ listing: listings })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(and(eq(listings.slug, slug), publiclyVisible()))
    .limit(1);
  if (!row) throw notFound('This listing is not available.');
  const listing = row.listing;
  if (listing.ownerId === reporter.id) {
    throw badRequest("You can't report your own listing.", 'own_listing');
  }

  try {
    await db.insert(listingReports).values({
      listingId: listing.id,
      reporterId: reporter.id,
      reason,
      details,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) return { alreadyReported: true };
    throw error;
  }

  const [counted] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(listingReports)
    .where(and(eq(listingReports.listingId, listing.id), isNull(listingReports.resolvedAt)));
  if (Number(counted?.n ?? 0) >= REPORTS_TO_HIDE) await hideForReview(listing.id);
  return { alreadyReported: false };
}

async function hideForReview(listingId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ listing: listings, owner: { email: users.email, fullName: users.fullName } })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.ownerId))
      .where(eq(listings.id, listingId))
      .for('update');
    if (!row || !['active', 'paused'].includes(row.listing.status)) return;
    await tx
      .update(listings)
      .set({
        status: 'suspended',
        moderationReason: HIDDEN_BY_REPORTS_REASON,
        reportHiddenAt: new Date(),
      })
      .where(eq(listings.id, listingId));
    await queueEmail(
      tx,
      row.owner.email,
      'listing_hidden_reports',
      listingSuspendedTemplate({
        ownerName: row.owner.fullName.split(' ')[0] ?? row.owner.fullName,
        title: row.listing.title,
        url: `${env.APP_URL}/my/listings`,
        reason: HIDDEN_BY_REPORTS_REASON,
      }),
    );
  });
  kickOutbox();
}

export async function listReportGroups(open: boolean): Promise<ListingReportGroup[]> {
  const reporter = alias(users, 'reporter');
  const rows = await db
    .select({
      report: listingReports,
      reporterName: reporter.fullName,
      listing: listings,
      owner: {
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        status: users.status,
        role: users.role,
      },
    })
    .from(listingReports)
    .innerJoin(listings, eq(listings.id, listingReports.listingId))
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(reporter, eq(reporter.id, listingReports.reporterId))
    .where(open ? isNull(listingReports.resolvedAt) : isNotNull(listingReports.resolvedAt))
    .orderBy(desc(listingReports.createdAt))
    .limit(500);

  const photos = await photosByListing([...new Set(rows.map((r) => r.listing.id))]);
  const groups = new Map<number, ListingReportGroup>();
  for (const r of rows) {
    let group = groups.get(r.listing.id);
    if (!group) {
      const cover = photos.get(r.listing.id)?.[0];
      group = {
        listing: {
          id: r.listing.id,
          slug: r.listing.slug,
          title: r.listing.title,
          status: r.listing.status,
          thumbUrl: cover ? toPhoto(cover).thumbUrl : null,
          hiddenByReports: r.listing.reportHiddenAt !== null,
        },
        owner: r.owner,
        reports: [],
        openCount: 0,
        lastReportedAt: r.report.createdAt.toISOString(),
        resolution: r.report.resolution,
      };
      groups.set(r.listing.id, group);
    }
    group.reports.push({
      id: r.report.id,
      reason: r.report.reason,
      details: r.report.details,
      reporter: { id: r.report.reporterId, fullName: r.reporterName },
      createdAt: r.report.createdAt.toISOString(),
    });
    if (!r.report.resolvedAt) group.openCount++;
  }
  return [...groups.values()];
}

export async function countOpenReports(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COUNT(DISTINCT ${listingReports.listingId})` })
    .from(listingReports)
    .where(isNull(listingReports.resolvedAt));
  return Number(row?.n ?? 0);
}

async function resolve(admin: User, listingId: number, resolution: 'dismissed' | 'removed') {
  const [result] = await db
    .update(listingReports)
    .set({ resolvedAt: new Date(), resolvedBy: admin.id, resolution })
    .where(and(eq(listingReports.listingId, listingId), isNull(listingReports.resolvedAt)));
  if (result.affectedRows === 0) throw notFound('There are no open reports for this listing.');
}

export async function dismissReports(admin: User, listingId: number): Promise<void> {
  await resolve(admin, listingId, 'dismissed');
  const [listing] = await db
    .select({ status: listings.status, reportHiddenAt: listings.reportHiddenAt })
    .from(listings)
    .where(eq(listings.id, listingId));
  if (listing?.status === 'suspended' && listing.reportHiddenAt) {
    await reinstateListing(admin, listingId);
  }
}

export async function removeReportedListing(
  admin: User,
  listingId: number,
  reason: string,
): Promise<void> {
  await resolve(admin, listingId, 'removed');
  await suspendListing(admin, listingId, reason);
}
