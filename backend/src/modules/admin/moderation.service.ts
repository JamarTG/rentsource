import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { AdminListing, ListingStatus, Paginated } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db, type DbOrTx } from '../../db/client.js';
import {
  categories,
  listings,
  moderationActions,
  parishes,
  users,
  type Listing,
  type User,
} from '../../db/schema/index.js';
import { conflict, notFound } from '../../lib/errors.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import {
  listingLiveTemplate,
  listingRejectedTemplate,
  listingSuspendedTemplate,
} from '../../lib/email/templates/listings.js';
import { photosByListing } from '../listings/photos.queries.js';
import { promotionsByListing } from '../promotions/promotions.service.js';
import { toOwnerListing } from '../listings/listings.serializer.js';

const PAGE_SIZE = 25;
const DAY_MS = 24 * 60 * 60 * 1000;

const adminColumns = {
  listing: listings,
  owner: { id: users.id, fullName: users.fullName, email: users.email, status: users.status },
  categoryName: categories.name,
  parishName: parishes.name,
};

function selectAdminListings() {
  return db
    .select(adminColumns)
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(categories, eq(categories.id, listings.categoryId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId));
}

type AdminRow = Awaited<ReturnType<typeof selectAdminListings>>[number];

async function toAdminListings(rows: AdminRow[]): Promise<AdminListing[]> {
  const ids = rows.map((r) => r.listing.id);
  const [photos, promotions] = await Promise.all([photosByListing(ids), promotionsByListing(ids)]);
  return rows.map((r) => ({
    ...toOwnerListing(r.listing, photos.get(r.listing.id) ?? [], promotions.get(r.listing.id)),
    owner: r.owner,
    categoryName: r.categoryName,
    parishName: r.parishName,
    autoFlags: r.listing.autoFlags ?? [],
  }));
}

export async function listForModeration(
  status: ListingStatus,
  page: number,
): Promise<Paginated<AdminListing>> {
  const [totals] = await db
    .select({ total: count() })
    .from(listings)
    .where(eq(listings.status, status));
  const total = totals?.total ?? 0;
  // The review queue is oldest-first (fair to owners); everything else newest-first.
  const order = status === 'pending_review' ? listings.submittedAt : desc(listings.updatedAt);
  const rows = await selectAdminListings()
    .where(eq(listings.status, status))
    .orderBy(order)
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  return {
    items: await toAdminListings(rows),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

export async function getAdminListing(listingId: number): Promise<AdminListing> {
  const rows = await selectAdminListings().where(eq(listings.id, listingId)).limit(1);
  const [listing] = await toAdminListings(rows);
  if (!listing) throw notFound('Listing not found.');
  return listing;
}

type Action = 'approve' | 'reject' | 'suspend' | 'reinstate';

/**
 * Applies a moderation decision atomically: the status change only happens if the listing
 * is still in one of the `from` states, and the audit record is written in the same transaction.
 */
async function applyDecision(
  admin: User,
  listingId: number,
  action: Action,
  from: ListingStatus[],
  decide: (listing: Listing) => Partial<Listing>,
  reason: string | null,
  afterUpdate: (
    tx: DbOrTx,
    listing: Listing,
    owner: Pick<User, 'email' | 'fullName'>,
  ) => Promise<void>,
): Promise<AdminListing> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ listing: listings, owner: { email: users.email, fullName: users.fullName } })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.ownerId))
      .where(eq(listings.id, listingId))
      .for('update');
    if (!row) throw notFound('Listing not found.');
    if (!from.includes(row.listing.status)) {
      throw conflict(
        `This listing is "${row.listing.status}" and can't be ${action}d.`,
        'invalid_status',
      );
    }

    const changes = decide(row.listing);
    await tx
      .update(listings)
      .set(changes)
      .where(and(eq(listings.id, listingId), inArray(listings.status, from)));
    await tx.insert(moderationActions).values({ listingId, adminId: admin.id, action, reason });
    await afterUpdate(tx, { ...row.listing, ...changes }, row.owner);
  });
  kickOutbox();
  return getAdminListing(listingId);
}

const listingUrl = (l: Listing) => `${env.APP_URL}/listings/${l.slug}`;
const dashboardUrl = (l: Listing) => `${env.APP_URL}/my/listings/${l.id}`;
const firstName = (fullName: string) => fullName.split(/\s+/)[0] ?? fullName;

export function approveListing(admin: User, listingId: number) {
  return applyDecision(
    admin,
    listingId,
    'approve',
    ['pending_review'],
    () => {
      // Listing is free: approval puts it live straight away.
      const now = new Date();
      return {
        status: 'active',
        approvedAt: now,
        activatedAt: now,
        expiresAt: new Date(now.getTime() + env.LISTING_DAYS * DAY_MS),
        moderationReason: null,
        autoFlags: null,
      };
    },
    null,
    async (tx, listing, owner) => {
      const ref = { ownerName: firstName(owner.fullName), title: listing.title };
      await queueEmail(
        tx,
        owner.email,
        'listing_approved',
        listingLiveTemplate({ ...ref, url: listingUrl(listing), expiresAt: listing.expiresAt! }),
      );
    },
  );
}

export function rejectListing(admin: User, listingId: number, reason: string) {
  return applyDecision(
    admin,
    listingId,
    'reject',
    ['pending_review'],
    () => ({ status: 'rejected', moderationReason: reason }),
    reason,
    async (tx, listing, owner) => {
      await queueEmail(
        tx,
        owner.email,
        'listing_rejected',
        listingRejectedTemplate({
          ownerName: firstName(owner.fullName),
          title: listing.title,
          url: dashboardUrl(listing),
          reason,
        }),
      );
    },
  );
}

export function suspendListing(admin: User, listingId: number, reason: string) {
  return applyDecision(
    admin,
    listingId,
    'suspend',
    ['pending_review', 'pending_payment', 'active', 'paused', 'expired', 'suspended'],
    () => ({ status: 'suspended', moderationReason: reason, reportHiddenAt: null }),
    reason,
    async (tx, listing, owner) => {
      await queueEmail(
        tx,
        owner.email,
        'listing_suspended',
        listingSuspendedTemplate({
          ownerName: firstName(owner.fullName),
          title: listing.title,
          url: `${env.APP_URL}/my/listings`,
          reason,
        }),
      );
    },
  );
}

/** Puts a suspended listing back where it would have been: live, expired, awaiting payment, or in review. */
export function reinstateListing(admin: User, listingId: number) {
  return applyDecision(
    admin,
    listingId,
    'reinstate',
    ['suspended'],
    (listing) => {
      const now = Date.now();
      const base = { moderationReason: null, reportHiddenAt: null };
      if (listing.activatedAt && listing.expiresAt) {
        const status: ListingStatus = listing.expiresAt.getTime() > now ? 'active' : 'expired';
        return { ...base, status };
      }
      if (listing.approvedAt) {
        // Approved before listings were free, but never went live: put it live now.
        return {
          ...base,
          status: 'active' as const,
          activatedAt: new Date(now),
          expiresAt: new Date(now + env.LISTING_DAYS * DAY_MS),
        };
      }
      return { ...base, status: 'pending_review' as const };
    },
    null,
    async () => {},
  );
}
