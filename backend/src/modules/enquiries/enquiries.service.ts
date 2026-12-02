import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import type { EnquiryStatus, ReceivedEnquiry, SentEnquiry } from '@rentsource/shared';
import { enquiryInputSchema } from '@rentsource/shared';
import type { z } from 'zod';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  conversations,
  enquiries,
  listings,
  users,
  type Enquiry,
  type User,
} from '../../db/schema/index.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import {
  enquiryReceivedTemplate,
  enquirySentTemplate,
} from '../../lib/email/templates/enquiries.js';
import { photosByListing } from '../listings/photos.queries.js';
import { publiclyVisible } from '../listings/listings.public.js';
import { photoKeys, publicDisplayName } from '../listings/listings.serializer.js';
import { storage } from '../../lib/storage.js';
import { postRequestMessage } from '../messages/messages.service.js';
import { markOwnerResponded } from './response.js';
import { rateable, renterRatings } from '../ratings/ratings.service.js';

type EnquiryData = z.output<typeof enquiryInputSchema>;

/** Stops accidental double-sends and spamming one owner about the same item. */
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] ?? fullName;

export async function createEnquiry(
  renter: User,
  slug: string,
  data: EnquiryData,
): Promise<Enquiry> {
  // Only publicly visible listings accept requests.
  const [row] = await db
    .select({
      listing: listings,
      owner: { id: users.id, fullName: users.fullName, email: users.email },
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(and(eq(listings.slug, slug), publiclyVisible()))
    .limit(1);
  if (!row) throw notFound('This listing is not available.');
  const { listing, owner } = row;

  if (owner.id === renter.id)
    throw badRequest("You can't send a request for your own listing.", 'own_listing');
  if (data.fulfilment === 'delivery' && !listing.deliveryAvailable) {
    throw badRequest('This owner does not deliver. Choose pickup instead.', 'delivery_unavailable');
  }
  if (data.fulfilment === 'pickup' && !listing.pickupAvailable) {
    throw badRequest('This item is delivery only.', 'pickup_unavailable');
  }

  const [recent] = await db
    .select({ id: enquiries.id })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.renterId, renter.id),
        eq(enquiries.listingId, listing.id),
        gt(enquiries.createdAt, new Date(Date.now() - DUPLICATE_WINDOW_MS)),
      ),
    )
    .limit(1);
  if (recent) {
    throw conflict(
      'You already sent a request for this item today. The owner will contact you; check "My requests" for updates.',
      'duplicate_enquiry',
    );
  }

  const fulfilment =
    data.fulfilment ??
    (listing.pickupAvailable && listing.deliveryAvailable
      ? 'either'
      : listing.pickupAvailable
        ? 'pickup'
        : 'delivery');
  const phone = data.phone ?? renter.phone;
  const listingUrl = `${env.APP_URL}/listings/${listing.slug}`;
  const details = {
    listingTitle: listing.title,
    listingUrl,
    startDate: data.startDate,
    endDate: data.endDate,
    fulfilment,
    message: data.message,
  };

  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(enquiries)
      .values({
        listingId: listing.id,
        ownerId: owner.id,
        renterId: renter.id,
        listingTitle: listing.title,
        renterName: renter.fullName,
        renterEmail: renter.email,
        renterPhone: phone,
        startDate: data.startDate,
        endDate: data.endDate,
        fulfilment,
        message: data.message,
      })
      .$returningId();

    await postRequestMessage(tx, listing, renter.id, created!.id, data.message);

    await queueEmail(
      tx,
      owner.email,
      'enquiry_received',
      enquiryReceivedTemplate({
        ...details,
        ownerName: firstName(owner.fullName),
        renterName: renter.fullName,
        renterEmail: renter.email,
        renterPhone: phone,
        dashboardUrl: `${env.APP_URL}/my/enquiries`,
      }),
      { replyTo: renter.email },
    );
    await queueEmail(
      tx,
      renter.email,
      'enquiry_sent',
      enquirySentTemplate({
        ...details,
        renterName: firstName(renter.fullName),
        ownerName: publicDisplayName(owner.fullName),
        sentUrl: `${env.APP_URL}/my/enquiries`,
      }),
    );
    return created!.id;
  });

  kickOutbox();
  const [enquiry] = await db.select().from(enquiries).where(eq(enquiries.id, id));
  return enquiry!;
}

async function thumbnails(listingIds: number[]): Promise<Map<number, string | null>> {
  const photos = await photosByListing([...new Set(listingIds)]);
  const result = new Map<number, string | null>();
  for (const id of listingIds) {
    const cover = photos.get(id)?.[0];
    result.set(id, cover ? storage.publicUrl(photoKeys(cover.storageKey).thumb) : null);
  }
  return result;
}

export async function listReceived(
  ownerId: number,
  status?: EnquiryStatus,
): Promise<ReceivedEnquiry[]> {
  const rows = await db
    .select({
      enquiry: enquiries,
      slug: listings.slug,
      conversationId: conversations.id,
      renterSince: users.createdAt,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(users, eq(users.id, enquiries.renterId))
    .leftJoin(
      conversations,
      and(
        eq(conversations.listingId, enquiries.listingId),
        eq(conversations.renterId, enquiries.renterId),
      ),
    )
    .where(
      status
        ? and(eq(enquiries.ownerId, ownerId), eq(enquiries.status, status))
        : eq(enquiries.ownerId, ownerId),
    )
    .orderBy(desc(enquiries.createdAt))
    .limit(200);
  const thumbs = await thumbnails(rows.map((r) => r.enquiry.listingId));
  return rows.map(({ enquiry: e, slug, conversationId, renterSince }) => ({
    id: e.id,
    conversationId,
    status: e.status,
    createdAt: e.createdAt.toISOString(),
    startDate: e.startDate,
    endDate: e.endDate,
    fulfilment: e.fulfilment,
    message: e.message,
    renter: {
      name: e.renterName,
      email: e.renterEmail,
      phone: e.renterPhone,
      memberSince: renterSince.toISOString(),
    },
    listing: {
      id: e.listingId,
      slug,
      title: e.listingTitle,
      thumbUrl: thumbs.get(e.listingId) ?? null,
    },
  }));
}

export async function listSent(renterId: number): Promise<SentEnquiry[]> {
  const rows = await db
    .select({
      enquiry: enquiries,
      slug: listings.slug,
      ownerName: users.fullName,
      conversationId: conversations.id,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(users, eq(users.id, enquiries.ownerId))
    .leftJoin(
      conversations,
      and(
        eq(conversations.listingId, enquiries.listingId),
        eq(conversations.renterId, enquiries.renterId),
      ),
    )
    .where(eq(enquiries.renterId, renterId))
    .orderBy(desc(enquiries.createdAt))
    .limit(200);
  const listingIds = rows.map((r) => r.enquiry.listingId);
  const [thumbs, rated] = await Promise.all([
    thumbnails(listingIds),
    renterRatings(renterId, [...new Set(listingIds)]),
  ]);
  return rows.map(({ enquiry: e, slug, ownerName, conversationId }) => ({
    id: e.id,
    conversationId,
    status: e.status,
    createdAt: e.createdAt.toISOString(),
    startDate: e.startDate,
    endDate: e.endDate,
    fulfilment: e.fulfilment,
    message: e.message,
    ownerName: publicDisplayName(ownerName),
    listing: { slug, title: e.listingTitle, thumbUrl: thumbs.get(e.listingId) ?? null },
    rating: rated.get(e.listingId) ?? null,
    canRate: rateable(e),
  }));
}

/** Only the listing's owner can change a request's status. */
export async function updateStatus(
  owner: User,
  enquiryId: number,
  status: EnquiryStatus,
): Promise<void> {
  const [enquiry] = await db
    .select({ ownerId: enquiries.ownerId })
    .from(enquiries)
    .where(eq(enquiries.id, enquiryId))
    .limit(1);
  // Someone else's request looks exactly like a missing one.
  if (!enquiry || enquiry.ownerId !== owner.id) throw notFound('Request not found.');
  await db.transaction(async (tx) => {
    await tx
      .update(enquiries)
      .set({ status })
      .where(and(eq(enquiries.id, enquiryId), eq(enquiries.ownerId, owner.id)));
    if (status !== 'new') await markOwnerResponded(tx, { ownerId: owner.id, enquiryId });
  });
}

export async function countNewReceived(ownerId: number): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(enquiries)
    .where(and(eq(enquiries.ownerId, ownerId), isNull(enquiries.ownerSeenAt)));
  return row?.n ?? 0;
}

export async function markReceivedSeen(ownerId: number): Promise<void> {
  await db
    .update(enquiries)
    .set({ ownerSeenAt: new Date() })
    .where(and(eq(enquiries.ownerId, ownerId), isNull(enquiries.ownerSeenAt)));
}
