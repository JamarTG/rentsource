import { randomUUID } from 'node:crypto';
import { and, asc, count, eq, max } from 'drizzle-orm';
import { MAX_LISTING_PHOTOS, type ListingStatus } from '@rentsource/shared';
import { db } from '../../db/client.js';
import { listingPhotos, listings, type User } from '../../db/schema/index.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { processListingPhoto } from '../../lib/images.js';
import { logger } from '../../lib/logger.js';
import { storage } from '../../lib/storage.js';
import { getOwnedListing } from './listings.service.js';
import { photoKeys } from './listings.serializer.js';

/** Before review, a listing may have no photos. Once submitted it must always keep one. */
const MAY_HAVE_NO_PHOTOS: ListingStatus[] = ['draft', 'rejected'];

async function deleteFiles(storageKey: string) {
  const keys = photoKeys(storageKey);
  await Promise.all([storage.delete(keys.full), storage.delete(keys.thumb)]).catch((error) =>
    logger.warn({ err: error, storageKey }, 'Failed to delete photo files'),
  );
}

export async function addPhoto(owner: User, listingId: number, upload: Buffer): Promise<void> {
  const listing = await getOwnedListing(owner.id, listingId);
  if (listing.status === 'suspended')
    throw conflict('This listing is suspended and cannot be edited.', 'listing_locked');

  // Process before touching the database: it's the slow part and the most likely to fail.
  const processed = await processListingPhoto(upload);
  const storageKey = `listings/${randomUUID()}`;
  const keys = photoKeys(storageKey);
  await storage.put(keys.full, processed.full.data, 'image/webp');
  await storage.put(keys.thumb, processed.thumb.data, 'image/webp');

  try {
    await db.transaction(async (tx) => {
      // Lock the listing row so two uploads at once can't exceed the photo limit.
      await tx
        .select({ id: listings.id })
        .from(listings)
        .where(eq(listings.id, listing.id))
        .for('update');
      const [stats] = await tx
        .select({ total: count(), highest: max(listingPhotos.sortOrder) })
        .from(listingPhotos)
        .where(eq(listingPhotos.listingId, listing.id));
      if ((stats?.total ?? 0) >= MAX_LISTING_PHOTOS) {
        throw badRequest(
          `A listing can have up to ${MAX_LISTING_PHOTOS} photos.`,
          'too_many_photos',
        );
      }
      await tx.insert(listingPhotos).values({
        listingId: listing.id,
        storageKey,
        width: processed.full.width,
        height: processed.full.height,
        sortOrder: (stats?.highest ?? -1) + 1,
      });
    });
  } catch (error) {
    await deleteFiles(storageKey);
    throw error;
  }
}

export async function deletePhoto(owner: User, listingId: number, photoId: number): Promise<void> {
  const listing = await getOwnedListing(owner.id, listingId);
  if (listing.status === 'suspended')
    throw conflict('This listing is suspended and cannot be edited.', 'listing_locked');

  const storageKey = await db.transaction(async (tx) => {
    await tx
      .select({ id: listings.id })
      .from(listings)
      .where(eq(listings.id, listing.id))
      .for('update');
    const photos = await tx
      .select()
      .from(listingPhotos)
      .where(eq(listingPhotos.listingId, listing.id));
    const photo = photos.find((p) => p.id === photoId);
    if (!photo) throw notFound('Photo not found.');
    if (photos.length === 1 && !MAY_HAVE_NO_PHOTOS.includes(listing.status)) {
      throw badRequest(
        'A submitted listing needs at least one photo. Add another before removing this one.',
        'photo_required',
      );
    }
    await tx.delete(listingPhotos).where(eq(listingPhotos.id, photo.id));
    return photo.storageKey;
  });
  await deleteFiles(storageKey);
}

/** `photoIds` must list every photo of the listing exactly once, in the new order. */
export async function reorderPhotos(
  owner: User,
  listingId: number,
  photoIds: number[],
): Promise<void> {
  const listing = await getOwnedListing(owner.id, listingId);
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ id: listingPhotos.id })
      .from(listingPhotos)
      .where(eq(listingPhotos.listingId, listing.id))
      .orderBy(asc(listingPhotos.sortOrder))
      .for('update');
    const currentIds = new Set(current.map((p) => p.id));
    const valid =
      photoIds.length === currentIds.size &&
      new Set(photoIds).size === photoIds.length &&
      photoIds.every((id) => currentIds.has(id));
    if (!valid)
      throw badRequest(
        'The photo list is out of date. Refresh and try again.',
        'invalid_photo_order',
      );

    for (const [index, id] of photoIds.entries()) {
      await tx
        .update(listingPhotos)
        .set({ sortOrder: index })
        .where(and(eq(listingPhotos.id, id), eq(listingPhotos.listingId, listing.id)));
    }
  });
}
