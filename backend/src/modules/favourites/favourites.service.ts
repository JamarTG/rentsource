import { and, desc, eq } from 'drizzle-orm';
import type { ListingSummary } from '@rentsource/shared';
import { db } from '../../db/client.js';
import { favourites, type User } from '../../db/schema/index.js';
import { notFound } from '../../lib/errors.js';
import { favouriteListings, isVisibleListingId } from '../listings/listings.public.js';

export async function listFavourites(user: User): Promise<ListingSummary[]> {
  return favouriteListings(user.id);
}

export async function favouriteIds(user: User): Promise<number[]> {
  const rows = await db
    .select({ listingId: favourites.listingId })
    .from(favourites)
    .where(eq(favourites.userId, user.id))
    .orderBy(desc(favourites.createdAt));
  return rows.map((r) => r.listingId);
}

export async function addFavourite(user: User, listingId: number): Promise<void> {
  if (!(await isVisibleListingId(listingId))) throw notFound('Listing not found.');
  await db
    .insert(favourites)
    .values({ userId: user.id, listingId })
    .onDuplicateKeyUpdate({ set: { userId: user.id } });
}

export async function removeFavourite(user: User, listingId: number): Promise<void> {
  await db
    .delete(favourites)
    .where(and(eq(favourites.userId, user.id), eq(favourites.listingId, listingId)));
}
