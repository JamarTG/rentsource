import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNotNull, or } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  authTokens,
  businessVerifications,
  emailOutbox,
  enquiries,
  favourites,
  listingPhotos,
  listings,
  messages,
  orders,
  ownerContactSettings,
  savedSearches,
  sessions,
  users,
  wantedPosts,
  type User,
} from '../../db/schema/index.js';
import { badRequest, forbidden } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { storage } from '../../lib/storage.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { removeListings } from '../listings/search-engine.js';
import { DELETED_USER_NAME, photoKeys } from '../listings/listings.serializer.js';
import { deleteChatPhotosBy } from '../messages/messages.service.js';

/** Shown in place of messages written by someone who has since deleted their account. */
export const DELETED_MESSAGE_BODY =
  'This message was removed because the sender deleted their account.';

const photoUrl = (storageKey: string) =>
  `${env.APP_URL}${storage.publicUrl(photoKeys(storageKey).full)}`;

/**
 * Erases an account (right to erasure). Personal details are removed; payment records are
 * kept for tax and accounting, so the user row stays as an anonymous "Deleted user".
 *
 * - Deleted: sessions, tokens, contact settings, favourites, saved searches, wanted posts,
 *   rental requests, queued emails, and listings never paid for (with their photos and chats).
 * - Kept but emptied: listings with orders (expired, no description or photos), and the
 *   person's messages in other people's chats (text replaced with a notice).
 * - Kept: orders and payments, reports they filed, moderation history.
 */
export async function deleteAccount(
  user: User,
  confirmation: { password?: string; confirm?: string },
): Promise<void> {
  if (user.role === 'admin') {
    throw forbidden(
      'Admin accounts are managed by the site owner and can’t be deleted here.',
      'admin_account',
    );
  }
  if (user.hasPassword) {
    if (!(await verifyPassword(user.passwordHash, confirmation.password ?? ''))) {
      throw badRequest('That password is incorrect.', 'wrong_password');
    }
  } else if (confirmation.confirm?.trim().toUpperCase() !== 'DELETE') {
    // Made with Google and never given a password: typing DELETE confirms instead.
    throw badRequest('Type DELETE to confirm.', 'confirm_required');
  }

  const uid = user.id;
  const unusableHash = await hashPassword(randomUUID());
  const photoKeysToDelete: string[] = [];
  const unpaidListingIds: number[] = [];

  // Photos they sent in chats go too (their messages' text is replaced below).
  await deleteChatPhotosBy(uid);

  await db.transaction(async (tx) => {
    const ownListings = await tx
      .select({ id: listings.id })
      .from(listings)
      .where(eq(listings.ownerId, uid));
    const listingIds = ownListings.map((l) => l.id);

    if (listingIds.length) {
      const photos = await tx
        .select({ storageKey: listingPhotos.storageKey })
        .from(listingPhotos)
        .where(inArray(listingPhotos.listingId, listingIds));
      photoKeysToDelete.push(...photos.map((p) => p.storageKey));

      const paid = await tx
        .selectDistinct({ id: orders.listingId })
        .from(orders)
        .where(inArray(orders.listingId, listingIds));
      const paidIds = paid.map((p) => p.id);
      const unpaidIds = listingIds.filter((id) => !paidIds.includes(id));

      await tx.delete(listingPhotos).where(inArray(listingPhotos.listingId, listingIds));
      if (unpaidIds.length) await tx.delete(listings).where(inArray(listings.id, unpaidIds));
      unpaidListingIds.push(...unpaidIds);
      if (paidIds.length) {
        await tx
          .update(listings)
          .set({
            status: 'expired',
            expiresAt: new Date(),
            description: '',
            conditions: null,
            deliveryNotes: null,
            area: null,
            reportHiddenAt: null,
          })
          .where(inArray(listings.id, paidIds));
      }
    }

    await tx.delete(wantedPosts).where(eq(wantedPosts.userId, uid));
    await tx.delete(enquiries).where(or(eq(enquiries.renterId, uid), eq(enquiries.ownerId, uid)));
    await tx.update(messages).set({ body: DELETED_MESSAGE_BODY }).where(eq(messages.senderId, uid));
    await tx.delete(favourites).where(eq(favourites.userId, uid));
    await tx.delete(savedSearches).where(eq(savedSearches.userId, uid));
    await tx.delete(ownerContactSettings).where(eq(ownerContactSettings.userId, uid));
    // Verification: drop requests that never became a payment; keep approved ones as the
    // payment record (business name and fee), without the contact details.
    await tx
      .delete(businessVerifications)
      .where(
        and(
          eq(businessVerifications.userId, uid),
          inArray(businessVerifications.status, ['pending', 'rejected']),
        ),
      );
    await tx
      .update(businessVerifications)
      .set({ phone: '', address: '', website: null, verifiedUntil: new Date() })
      .where(eq(businessVerifications.userId, uid));
    await tx.delete(authTokens).where(eq(authTokens.userId, uid));
    await tx.delete(sessions).where(eq(sessions.userId, uid));
    await tx.delete(emailOutbox).where(eq(emailOutbox.toAddress, user.email));
    await tx
      .update(emailOutbox)
      .set({ replyTo: null })
      .where(and(isNotNull(emailOutbox.replyTo), eq(emailOutbox.replyTo, user.email)));

    await tx
      .update(users)
      .set({
        email: `deleted-${uid}@deleted.invalid`,
        fullName: DELETED_USER_NAME,
        phone: null,
        passwordHash: unusableHash,
        hasPassword: false,
        googleSub: null,
        status: 'deleted',
        suspensionReason: null,
        deletedAt: new Date(),
      })
      .where(eq(users.id, uid));
  });

  // Files go after the DB commit: a leftover file is harmless, a row pointing at no file is not.
  for (const key of photoKeysToDelete) {
    const keys = photoKeys(key);
    await Promise.all([storage.delete(keys.full), storage.delete(keys.thumb)]).catch((error) =>
      logger.warn({ err: error, storageKey: key }, 'Failed to delete photo files'),
    );
  }
  await removeListings(unpaidListingIds);
  logger.info({ userId: uid }, 'Account deleted by its owner');
}
