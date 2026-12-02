import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNotNull, or } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  authTokens,
  businessVerifications,
  conversations,
  emailOutbox,
  enquiries,
  favourites,
  listingPhotos,
  listingReports,
  listings,
  messages,
  orderItems,
  orders,
  ownerContactSettings,
  payments,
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

/** Shown in place of messages written by someone who has since deleted their account. */
export const DELETED_MESSAGE_BODY =
  'This message was removed because the sender deleted their account.';

const photoUrl = (storageKey: string) =>
  `${env.APP_URL}${storage.publicUrl(photoKeys(storageKey).full)}`;

/**
 * Everything RentSource holds about one person, as plain JSON they can download
 * (right of access and portability under the Data Protection Act 2020).
 */
export async function exportUserData(user: User) {
  const uid = user.id;

  const [
    contact,
    ownListings,
    sentRequests,
    receivedRequests,
    chats,
    saved,
    searches,
    wanted,
    reports,
    ownOrders,
    activeSessions,
    verifications,
  ] = await Promise.all([
    db.select().from(ownerContactSettings).where(eq(ownerContactSettings.userId, uid)),
    db.select().from(listings).where(eq(listings.ownerId, uid)).orderBy(asc(listings.createdAt)),
    db
      .select()
      .from(enquiries)
      .where(eq(enquiries.renterId, uid))
      .orderBy(asc(enquiries.createdAt)),
    db.select().from(enquiries).where(eq(enquiries.ownerId, uid)).orderBy(asc(enquiries.createdAt)),
    db
      .select()
      .from(conversations)
      .where(or(eq(conversations.ownerId, uid), eq(conversations.renterId, uid)))
      .orderBy(asc(conversations.createdAt)),
    db
      .select({
        listingId: favourites.listingId,
        title: listings.title,
        slug: listings.slug,
        savedAt: favourites.createdAt,
      })
      .from(favourites)
      .innerJoin(listings, eq(listings.id, favourites.listingId))
      .where(eq(favourites.userId, uid)),
    db.select().from(savedSearches).where(eq(savedSearches.userId, uid)),
    db.select().from(wantedPosts).where(eq(wantedPosts.userId, uid)),
    db
      .select({ report: listingReports, listingTitle: listings.title })
      .from(listingReports)
      .innerJoin(listings, eq(listings.id, listingReports.listingId))
      .where(eq(listingReports.reporterId, uid)),
    db.select().from(orders).where(eq(orders.userId, uid)).orderBy(asc(orders.createdAt)),
    db.select().from(sessions).where(eq(sessions.userId, uid)),
    db.select().from(businessVerifications).where(eq(businessVerifications.userId, uid)),
  ]);

  const listingIds = ownListings.map((l) => l.id);
  const conversationIds = chats.map((c) => c.id);
  const orderIds = ownOrders.map((o) => o.id);
  const [photos, chatMessages, items, orderPayments] = await Promise.all([
    listingIds.length
      ? db.select().from(listingPhotos).where(inArray(listingPhotos.listingId, listingIds))
      : [],
    conversationIds.length
      ? db
          .select()
          .from(messages)
          .where(inArray(messages.conversationId, conversationIds))
          .orderBy(asc(messages.id))
      : [],
    orderIds.length
      ? db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [],
    orderIds.length ? db.select().from(payments).where(inArray(payments.orderId, orderIds)) : [],
  ]);

  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      emailVerifiedAt: user.emailVerifiedAt,
      termsAcceptedAt: user.termsAcceptedAt,
      createdAt: user.createdAt,
    },
    contactSettings: contact[0]
      ? {
          showEmail: contact[0].showEmail,
          phoneNumber: contact[0].phoneNumber,
          showPhone: contact[0].showPhone,
          whatsappNumber: contact[0].whatsappNumber,
          showWhatsapp: contact[0].showWhatsapp,
        }
      : null,
    listings: ownListings.map((l) => ({
      id: l.id,
      title: l.title,
      description: l.description,
      priceCents: l.priceCents,
      pricePeriod: l.pricePeriod,
      status: l.status,
      pickupAvailable: l.pickupAvailable,
      deliveryAvailable: l.deliveryAvailable,
      deliveryNotes: l.deliveryNotes,
      deliveryFeeCents: l.deliveryFeeCents,
      conditions: l.conditions,
      createdAt: l.createdAt,
      photos: photos.filter((p) => p.listingId === l.id).map((p) => photoUrl(p.storageKey)),
    })),
    rentalRequests: {
      sent: sentRequests.map(requestRecord),
      received: receivedRequests.map(requestRecord),
    },
    conversations: chats.map((c) => ({
      id: c.id,
      youAre: c.ownerId === uid ? 'owner' : 'renter',
      listingId: c.listingId,
      wantedPostId: c.wantedId,
      messages: chatMessages
        .filter((m) => m.conversationId === c.id)
        .map((m) => ({
          from: m.senderId === uid ? 'you' : 'them',
          body: m.body,
          sentAt: m.createdAt,
        })),
    })),
    savedListings: saved,
    savedSearches: searches.map((s) => ({
      query: s.query,
      emailAlerts: s.emailAlerts,
      createdAt: s.createdAt,
    })),
    wantedPosts: wanted.map((w) => ({
      id: w.id,
      title: w.title,
      description: w.description,
      status: w.status,
      budgetCents: w.budgetCents,
      budgetPeriod: w.budgetPeriod,
      neededFrom: w.neededFrom,
      neededUntil: w.neededUntil,
      createdAt: w.createdAt,
    })),
    reportsYouMade: reports.map(({ report, listingTitle }) => ({
      listingTitle,
      reason: report.reason,
      details: report.details,
      createdAt: report.createdAt,
    })),
    orders: ownOrders.map((o) => ({
      id: o.id,
      listingId: o.listingId,
      status: o.status,
      totalCents: o.totalCents,
      currency: o.currency,
      paidAt: o.paidAt,
      createdAt: o.createdAt,
      items: items
        .filter((i) => i.orderId === o.id)
        .map((i) => ({ name: i.name, durationDays: i.durationDays, priceCents: i.priceCents })),
      payments: orderPayments
        .filter((p) => p.orderId === o.id)
        .map((p) => ({
          provider: p.provider,
          status: p.status,
          amountCents: p.amountCents,
          completedAt: p.completedAt,
        })),
    })),
    businessVerifications: verifications.map((v) => ({
      businessName: v.businessName,
      registrationNumber: v.registrationNumber,
      phone: v.phone,
      address: v.address,
      website: v.website,
      status: v.status,
      feeCents: v.feeCents,
      verifiedUntil: v.verifiedUntil,
      createdAt: v.createdAt,
    })),
    signedInDevices: activeSessions.map((s) => ({
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
    })),
  };
}

function requestRecord(r: typeof enquiries.$inferSelect) {
  return {
    listingTitle: r.listingTitle,
    renterName: r.renterName,
    renterEmail: r.renterEmail,
    renterPhone: r.renterPhone,
    startDate: r.startDate,
    endDate: r.endDate,
    fulfilment: r.fulfilment,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt,
  };
}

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
export async function deleteAccount(user: User, password: string): Promise<void> {
  if (user.role === 'admin') {
    throw forbidden(
      'Admin accounts are managed by the site owner and can’t be deleted here.',
      'admin_account',
    );
  }
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw badRequest('That password is incorrect.', 'wrong_password');
  }

  const uid = user.id;
  const unusableHash = await hashPassword(randomUUID());
  const photoKeysToDelete: string[] = [];
  const unpaidListingIds: number[] = [];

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
