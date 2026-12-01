import { asc, inArray } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { listingPhotos, type ListingPhotoRow } from '../../db/schema/index.js';

/** Photos for several listings at once, grouped by listing and in display order. */
export async function photosByListing(
  listingIds: number[],
): Promise<Map<number, ListingPhotoRow[]>> {
  const grouped = new Map<number, ListingPhotoRow[]>();
  if (listingIds.length === 0) return grouped;

  const rows = await db
    .select()
    .from(listingPhotos)
    .where(inArray(listingPhotos.listingId, listingIds))
    .orderBy(asc(listingPhotos.listingId), asc(listingPhotos.sortOrder), asc(listingPhotos.id));

  for (const row of rows) {
    const list = grouped.get(row.listingId) ?? [];
    list.push(row);
    grouped.set(row.listingId, list);
  }
  return grouped;
}
