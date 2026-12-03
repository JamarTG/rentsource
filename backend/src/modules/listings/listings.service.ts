import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { listingInputSchema, type ListingStatus, type OwnerListing } from '@rentsource/shared';
import type { z } from 'zod';
import { env } from '../../config/env.js';
import { db, isDuplicateKeyError } from '../../db/client.js';
import { listingPhotos, listings, type Listing, type User } from '../../db/schema/index.js';
import { badRequest, conflict, notFound, validationError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { uniqueSlug } from '../../lib/slug.js';
import { storage } from '../../lib/storage.js';
import { isAssignableCategory, parishExists } from '../catalog/catalog.service.js';
import { photosByListing } from './photos.queries.js';
import { promotionsByListing } from '../promotions/promotions.service.js';
import { photoKeys, toOwnerListing } from './listings.serializer.js';
import { indexListings, removeListings } from './search-engine.js';

type ListingData = z.output<typeof listingInputSchema>;

/** Statuses an owner may still edit. Suspended listings are frozen pending admin review. */
const DAY_MS = 24 * 60 * 60 * 1000;

const EDITABLE: ListingStatus[] = [
  'draft',
  'pending_review',
  'pending_payment',
  'active',
  'paused',
  'expired',
  'rejected',
];
/** Listings that never went live can be deleted outright; others keep their history. */
const DELETABLE: ListingStatus[] = ['draft', 'pending_review', 'rejected'];

async function assertReferences(data: ListingData) {
  const errors: Record<string, string[]> = {};
  if (!(await isAssignableCategory(data.categoryId)))
    errors.categoryId = ['Choose a specific category from the list'];
  if (!(await parishExists(data.parishId))) errors.parishId = ['Choose a parish from the list'];
  if (Object.keys(errors).length) throw validationError(errors);
}

/** Loads a listing owned by `ownerId`. Other people's listings look like they don't exist. */
export async function getOwnedListing(ownerId: number, listingId: number): Promise<Listing> {
  const [listing] = await db
    .select()
    .from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, ownerId)))
    .limit(1);
  if (!listing) throw notFound('Listing not found.');
  return listing;
}

export async function toOwnerView(listing: Listing): Promise<OwnerListing> {
  const [photos, promotions] = await Promise.all([
    photosByListing([listing.id]),
    promotionsByListing([listing.id]),
  ]);
  return toOwnerListing(listing, photos.get(listing.id) ?? [], promotions.get(listing.id));
}

export async function listOwnerListings(ownerId: number): Promise<OwnerListing[]> {
  const rows = await db
    .select()
    .from(listings)
    .where(eq(listings.ownerId, ownerId))
    .orderBy(desc(listings.updatedAt));
  const photos = await photosByListing(rows.map((r) => r.id));
  const promotions = await promotionsByListing(rows.map((r) => r.id));
  return rows.map((row) => toOwnerListing(row, photos.get(row.id) ?? [], promotions.get(row.id)));
}

export async function createListing(owner: User, data: ListingData): Promise<Listing> {
  await assertReferences(data);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const [created] = await db
        .insert(listings)
        .values({ ...data, ownerId: owner.id, slug: uniqueSlug(data.title), status: 'draft' })
        .$returningId();
      await indexListings([created!.id]);
      return getOwnedListing(owner.id, created!.id);
    } catch (error) {
      // A slug collision is astronomically unlikely, but retry with a new suffix if it happens.
      if (!isDuplicateKeyError(error)) throw error;
    }
  }
  throw new Error('Could not generate a unique listing slug');
}

export async function updateListing(
  owner: User,
  listingId: number,
  data: ListingData,
): Promise<Listing> {
  const listing = await getOwnedListing(owner.id, listingId);
  if (!EDITABLE.includes(listing.status)) {
    throw conflict(
      'This listing is suspended and cannot be edited. Please contact support.',
      'listing_locked',
    );
  }
  await assertReferences(data);

  const availabilityChanged = data.availabilityStatus !== listing.availabilityStatus;
  await db
    .update(listings)
    .set({ ...data, ...(availabilityChanged ? { availabilityUpdatedAt: new Date() } : {}) })
    .where(and(eq(listings.id, listing.id), inArray(listings.status, EDITABLE)));
  await indexListings([listing.id]);
  return getOwnedListing(owner.id, listingId);
}

export async function setAvailability(
  owner: User,
  listingId: number,
  availabilityStatus: Listing['availabilityStatus'],
): Promise<Listing> {
  const listing = await getOwnedListing(owner.id, listingId);
  if (!EDITABLE.includes(listing.status)) {
    throw conflict(
      'This listing is suspended and cannot be edited. Please contact support.',
      'listing_locked',
    );
  }
  if (listing.availabilityStatus !== availabilityStatus) {
    await db
      .update(listings)
      .set({ availabilityStatus, availabilityUpdatedAt: new Date() })
      .where(and(eq(listings.id, listing.id), inArray(listings.status, EDITABLE)));
  }
  return getOwnedListing(owner.id, listingId);
}

/**
 * Atomically moves a listing between statuses. The `from` check in the WHERE clause means
 * two simultaneous requests can't both succeed, and a stale page can't apply a bad transition.
 */
async function transition(
  listingId: number,
  ownerId: number,
  from: ListingStatus[],
  set: Partial<Listing>,
): Promise<boolean> {
  const [result] = await db
    .update(listings)
    .set(set)
    .where(
      and(
        eq(listings.id, listingId),
        eq(listings.ownerId, ownerId),
        inArray(listings.status, from),
      ),
    );
  return result.affectedRows === 1;
}

export async function submitForReview(owner: User, listingId: number): Promise<Listing> {
  const listing = await getOwnedListing(owner.id, listingId);
  const photos = (await photosByListing([listing.id])).get(listing.id) ?? [];
  if (photos.length === 0)
    throw badRequest('Add at least one photo before submitting.', 'photo_required');

  const ok = await transition(listing.id, owner.id, ['draft', 'rejected'], {
    status: 'pending_review',
    submittedAt: new Date(),
    moderationReason: null,
  });
  if (!ok)
    throw conflict(
      'Only drafts or listings that need changes can be submitted for review.',
      'invalid_status',
    );
  return getOwnedListing(owner.id, listingId);
}

export async function pauseListing(owner: User, listingId: number): Promise<Listing> {
  const ok = await transition(listingId, owner.id, ['active'], { status: 'paused' });
  if (!ok) {
    await getOwnedListing(owner.id, listingId); // 404 if not theirs
    throw conflict('Only live listings can be paused.', 'invalid_status');
  }
  return getOwnedListing(owner.id, listingId);
}

/** Paused time still counts towards the listing period; a resume after it ends lands on "expired". */
export async function resumeListing(owner: User, listingId: number): Promise<Listing> {
  const listing = await getOwnedListing(owner.id, listingId);
  const stillValid = listing.expiresAt !== null && listing.expiresAt.getTime() > Date.now();
  const ok = await transition(listing.id, owner.id, ['paused'], {
    status: stillValid ? 'active' : 'expired',
  });
  if (!ok) throw conflict('Only paused listings can be resumed.', 'invalid_status');
  return getOwnedListing(owner.id, listingId);
}

/**
 * Listing is free, so renewing is too: the listing runs for another LISTING_DAYS from today.
 * An expired listing goes live again; a paused one stays paused with the new end date.
 */
export async function renewListing(owner: User, listingId: number): Promise<Listing> {
  const listing = await getOwnedListing(owner.id, listingId);
  const ok = await transition(listing.id, owner.id, ['active', 'paused', 'expired'], {
    status: listing.status === 'paused' ? 'paused' : 'active',
    expiresAt: new Date(Date.now() + env.LISTING_DAYS * DAY_MS),
    expiryReminderSentAt: null,
  });
  if (!ok) throw conflict('Only approved listings can be renewed.', 'invalid_status');
  return getOwnedListing(owner.id, listingId);
}

export async function deleteListing(owner: User, listingId: number): Promise<void> {
  const listing = await getOwnedListing(owner.id, listingId);
  if (!DELETABLE.includes(listing.status) || listing.activatedAt !== null) {
    throw conflict('Listings that have been live can be paused but not deleted.', 'invalid_status');
  }

  const photos = await db
    .select()
    .from(listingPhotos)
    .where(eq(listingPhotos.listingId, listing.id));
  const [result] = await db
    .delete(listings)
    .where(
      and(
        eq(listings.id, listing.id),
        inArray(listings.status, DELETABLE),
        isNull(listings.activatedAt),
      ),
    );
  if (result.affectedRows !== 1)
    throw conflict('This listing changed. Refresh and try again.', 'invalid_status');
  await removeListings([listing.id]);

  // Files go after the DB row: a leftover file is harmless, a row pointing at no file is not.
  for (const photo of photos) {
    const keys = photoKeys(photo.storageKey);
    await Promise.all([storage.delete(keys.full), storage.delete(keys.thumb)]).catch((error) =>
      logger.warn({ err: error, photoId: photo.id }, 'Failed to delete photo files'),
    );
  }
}
