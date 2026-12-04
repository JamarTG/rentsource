import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import {
  formatJMD,
  messagePreview,
  PRICE_PERIOD_LABELS,
  UNSEND_WINDOW_MS,
  type ChatMessage,
  type ChatPhoto,
  type ConversationSummary,
  type ConversationThread,
} from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db, isDuplicateKeyError, type DbOrTx } from '../../db/client.js';
import {
  conversations,
  parishes,
  enquiries,
  listings,
  messages,
  users,
  type Conversation,
  type Listing,
  type Message,
  type User,
  wantedPosts,
} from '../../db/schema/index.js';
import { processListingPhoto } from '../../lib/images.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import {
  newMessageTemplate,
  staffMessageTemplate,
  staffReplyTemplate,
} from '../../lib/email/templates/messages.js';
import type { EmailListing } from '../../lib/email/layout.js';
import { storage } from '../../lib/storage.js';
import { logger } from '../../lib/logger.js';
import { markOwnerResponded } from '../enquiries/response.js';
import { verifiedBusinessNames } from '../verification/verification.service.js';
import { isPubliclyVisible, publiclyVisible } from '../listings/listings.public.js';
import { photosByListing } from '../listings/photos.queries.js';
import { photoKeys, publicDisplayName, toPhoto } from '../listings/listings.serializer.js';

const THREAD_LIMIT = 300;
/** How users see staff in chats and emails. */
export const STAFF_NAME = 'RentSource team';
const EMAIL_DELAY_MS = 5 * 60 * 1000;

const roleIn = (c: Conversation, userId: number) =>
  c.ownerId === userId ? ('owner' as const) : ('renter' as const);

async function findOrCreate(
  tx: DbOrTx,
  match: ReturnType<typeof and>,
  values: typeof conversations.$inferInsert,
): Promise<number> {
  const find = async () =>
    (await tx.select({ id: conversations.id }).from(conversations).where(match))[0]?.id;
  const existing = await find();
  if (existing) return existing;
  try {
    const [created] = await tx.insert(conversations).values(values).$returningId();
    return created!.id;
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    return (await find())!;
  }
}

function findOrCreateConversation(
  tx: DbOrTx,
  listing: Pick<Listing, 'id' | 'ownerId'>,
  renterId: number,
  now: Date,
): Promise<number> {
  return findOrCreate(
    tx,
    and(eq(conversations.listingId, listing.id), eq(conversations.renterId, renterId)),
    { listingId: listing.id, ownerId: listing.ownerId, renterId, lastMessageAt: now },
  );
}

/** The staff chat this admin has with this user, if any. */
export async function staffConversationWith(admin: User, userId: number): Promise<number | null> {
  const [row] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.isStaff, true),
        eq(conversations.ownerId, admin.id),
        eq(conversations.renterId, userId),
      ),
    );
  return row?.id ?? null;
}

/**
 * An admin messages a user directly (e.g. about a report or their verification). Reuses the
 * existing staff chat with that user, so there's one thread per admin and user.
 */
export async function messageUserAsStaff(
  admin: User,
  userId: number,
  body: string,
): Promise<number> {
  if (admin.role !== 'admin') throw notFound('Conversation not found.');
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) throw notFound('User not found.');
  if (target.role === 'admin')
    throw conflict('Staff accounts can’t be messaged here.', 'staff_target');
  if (target.status !== 'active') {
    throw conflict(
      'This person is banned or deleted, so they can’t read messages.',
      'recipient_unavailable',
    );
  }
  const now = new Date();
  return db.transaction(async (tx) => {
    const id = await findOrCreate(
      tx,
      and(
        eq(conversations.isStaff, true),
        eq(conversations.ownerId, admin.id),
        eq(conversations.renterId, userId),
      ),
      { isStaff: true, ownerId: admin.id, renterId: userId, lastMessageAt: now },
    );
    await appendMessage(tx, { id, ownerId: admin.id }, admin.id, body, now);
    return id;
  });
}

export async function startWantedReply(
  responder: User,
  wantedId: number,
  body: string,
): Promise<number> {
  const [post] = await db
    .select({ post: wantedPosts, posterStatus: users.status })
    .from(wantedPosts)
    .innerJoin(users, eq(users.id, wantedPosts.userId))
    .where(eq(wantedPosts.id, wantedId));
  if (
    !post ||
    post.post.status !== 'open' ||
    post.post.expiresAt <= new Date() ||
    post.posterStatus !== 'active'
  ) {
    throw notFound('This post is no longer open.');
  }
  if (post.post.userId === responder.id) {
    throw badRequest("You can't reply to your own post.", 'own_post');
  }
  const now = new Date();
  return db.transaction(async (tx) => {
    const id = await findOrCreate(
      tx,
      and(eq(conversations.wantedId, wantedId), eq(conversations.ownerId, responder.id)),
      { wantedId, ownerId: responder.id, renterId: post.post.userId, lastMessageAt: now },
    );
    await appendMessage(tx, { id, ownerId: responder.id }, responder.id, body, now);
    return id;
  });
}

export async function conversationForWanted(user: User, wantedId: number): Promise<number | null> {
  const [row] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.wantedId, wantedId), eq(conversations.ownerId, user.id)));
  return row?.id ?? null;
}

async function appendMessage(
  tx: DbOrTx,
  conversation: Pick<Conversation, 'id' | 'ownerId'>,
  senderId: number,
  body: string,
  now: Date,
  extra: {
    kind?: 'text' | 'request' | 'photo';
    enquiryId?: number;
    photo?: { key: string; width: number; height: number };
  } = {},
): Promise<number> {
  const [created] = await tx
    .insert(messages)
    .values({
      conversationId: conversation.id,
      senderId,
      body,
      kind: extra.kind ?? 'text',
      enquiryId: extra.enquiryId ?? null,
      photoKey: extra.photo?.key ?? null,
      photoWidth: extra.photo?.width ?? null,
      photoHeight: extra.photo?.height ?? null,
      createdAt: now,
    })
    .$returningId();
  const readColumn = conversation.ownerId === senderId ? 'ownerLastReadAt' : 'renterLastReadAt';
  await tx
    .update(conversations)
    .set({ lastMessageAt: now, [readColumn]: now })
    .where(eq(conversations.id, conversation.id));
  return created!.id;
}

async function publicListingBySlug(slug: string) {
  const [row] = await db
    .select({ listing: listings })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(and(eq(listings.slug, slug), publiclyVisible()))
    .limit(1);
  if (!row) throw notFound('This listing is not available.');
  return row.listing;
}

export async function startConversation(renter: User, slug: string, body: string): Promise<number> {
  const listing = await publicListingBySlug(slug);
  if (listing.ownerId === renter.id) {
    throw badRequest("You can't message yourself about your own listing.", 'own_listing');
  }
  const now = new Date();
  return db.transaction(async (tx) => {
    const id = await findOrCreateConversation(tx, listing, renter.id, now);
    await appendMessage(tx, { id, ownerId: listing.ownerId }, renter.id, body, now);
    return id;
  });
}

export async function postRequestMessage(
  tx: DbOrTx,
  listing: Pick<Listing, 'id' | 'ownerId'>,
  renterId: number,
  enquiryId: number,
  body: string,
): Promise<number> {
  const now = new Date();
  const id = await findOrCreateConversation(tx, listing, renterId, now);
  await appendMessage(tx, { id, ownerId: listing.ownerId }, renterId, body, now, {
    kind: 'request',
    enquiryId,
  });
  return id;
}

export async function conversationForListing(user: User, slug: string): Promise<number | null> {
  const [row] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .innerJoin(listings, eq(listings.id, conversations.listingId))
    .where(and(eq(listings.slug, slug), eq(conversations.renterId, user.id)));
  return row?.id ?? null;
}

function unreadFor(userId: number) {
  return sql<number>`(
    SELECT COUNT(*) FROM ${messages} m
    WHERE m.conversation_id = ${conversations.id}
      AND m.sender_id <> ${userId}
      AND m.deleted_at IS NULL
      AND m.created_at > COALESCE(
        CASE WHEN ${conversations.ownerId} = ${userId} THEN ${conversations.ownerLastReadAt} ELSE ${conversations.renterLastReadAt} END,
        '1970-01-01')
  )`;
}

const lastMessageId = sql<number | null>`(
  SELECT MAX(m2.id) FROM ${messages} m2 WHERE m2.conversation_id = ${conversations.id}
)`;

async function summaries(
  user: User,
  where: ReturnType<typeof and>,
): Promise<ConversationSummary[]> {
  const other = sql`CASE WHEN ${conversations.ownerId} = ${user.id} THEN ${conversations.renterId} ELSE ${conversations.ownerId} END`;
  const rows = await db
    .select({
      conversation: conversations,
      listing: listings,
      wanted: { id: wantedPosts.id, title: wantedPosts.title, status: wantedPosts.status },
      otherId: users.id,
      otherName: users.fullName,
      otherStatus: users.status,
      otherSince: users.createdAt,
      unread: unreadFor(user.id),
      lastMessageId,
    })
    .from(conversations)
    .leftJoin(listings, eq(listings.id, conversations.listingId))
    .leftJoin(wantedPosts, eq(wantedPosts.id, conversations.wantedId))
    .innerJoin(users, sql`${users.id} = ${other}`)
    .where(where)
    .orderBy(desc(conversations.lastMessageAt))
    .limit(200);
  if (rows.length === 0) return [];

  const lastIds = rows.map((r) => r.lastMessageId).filter((id): id is number => id !== null);
  const listingRows = rows.map((r) => r.listing).filter((l): l is Listing => l !== null);
  const ownerIds = [...new Set(listingRows.map((l) => l.ownerId))];
  const [lastMessages, photos, ownerStatuses, businesses] = await Promise.all([
    lastIds.length
      ? db.select().from(messages).where(inArray(messages.id, lastIds))
      : Promise.resolve([]),
    photosByListing(listingRows.map((l) => l.id)),
    ownerIds.length
      ? db
          .select({ id: users.id, status: users.status })
          .from(users)
          .where(inArray(users.id, ownerIds))
      : Promise.resolve([]),
    verifiedBusinessNames([...new Set(rows.map((r) => r.otherId))]),
  ]);

  return rows.map((r) => {
    const last = lastMessages.find((m) => m.id === r.lastMessageId);
    const listing = r.listing;
    const firstPhoto = listing ? photos.get(listing.id)?.[0] : undefined;
    const ownerStatus = listing
      ? (ownerStatuses.find((o) => o.id === listing.ownerId)?.status ?? 'suspended')
      : 'suspended';
    const staffChat = r.conversation.isStaff;
    const viewerIsStaff = staffChat && r.conversation.ownerId === user.id;
    const hideIdentity = staffChat && !viewerIsStaff;
    return {
      id: r.conversation.id,
      role: roleIn(r.conversation, user.id),
      otherParty: {
        // Users never see a staff member's own name, only the team.
        name: hideIdentity ? STAFF_NAME : publicDisplayName(r.otherName),
        available: r.otherStatus === 'active',
        memberSince: hideIdentity ? null : r.otherSince.toISOString(),
        verifiedBusiness: hideIdentity ? null : (businesses.get(r.otherId) ?? null),
      },
      listing: listing
        ? {
            id: listing.id,
            slug: listing.slug,
            title: listing.title,
            thumbUrl: firstPhoto ? toPhoto(firstPhoto).thumbUrl : null,
            priceCents: listing.priceCents,
            pricePeriod: listing.pricePeriod,
            live: isPubliclyVisible(listing, { status: ownerStatus }),
          }
        : null,
      wanted: r.wanted?.id
        ? { id: r.wanted.id, title: r.wanted.title, open: r.wanted.status === 'open' }
        : null,
      staff: staffChat ? { userId: viewerIsStaff ? r.conversation.renterId : null } : null,
      lastMessage: last
        ? {
            body: messagePreview(last.kind, last.body, last.deletedAt !== null),
            mine: last.senderId === user.id,
            createdAt: last.createdAt.toISOString(),
          }
        : null,
      unread: Number(r.unread ?? 0),
      lastMessageAt: r.conversation.lastMessageAt.toISOString(),
    };
  });
}

const mine = (userId: number) =>
  or(eq(conversations.ownerId, userId), eq(conversations.renterId, userId));

export function listConversations(user: User): Promise<ConversationSummary[]> {
  return summaries(user, and(mine(user.id)));
}

export async function ownConversation(user: User, conversationId: number): Promise<Conversation> {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), mine(user.id)));
  if (!conversation) throw notFound('Conversation not found.');
  return conversation;
}

export async function getThread(
  user: User,
  conversationId: number,
  afterId?: number,
): Promise<ConversationThread> {
  const conversation = await ownConversation(user, conversationId);
  const rows = await db
    .select({ message: messages, startDate: enquiries.startDate, endDate: enquiries.endDate })
    .from(messages)
    .leftJoin(enquiries, eq(enquiries.id, messages.enquiryId))
    .where(
      and(
        eq(messages.conversationId, conversation.id),
        afterId ? gt(messages.id, afterId) : undefined,
      ),
    )
    .orderBy(desc(messages.id))
    .limit(THREAD_LIMIT);

  const role = roleIn(conversation, user.id);
  const hasUnread = rows.some(
    (r) =>
      r.message.senderId !== user.id &&
      r.message.createdAt >
        ((role === 'owner' ? conversation.ownerLastReadAt : conversation.renterLastReadAt) ??
          new Date(0)),
  );
  if (hasUnread) {
    await db
      .update(conversations)
      .set(role === 'owner' ? { ownerLastReadAt: new Date() } : { renterLastReadAt: new Date() })
      .where(eq(conversations.id, conversation.id));
  }

  const [summary] = await summaries(user, eq(conversations.id, conversation.id));
  const chat: ChatMessage[] = rows.reverse().map((r) => {
    const deleted = r.message.deletedAt !== null;
    return {
      id: r.message.id,
      kind: r.message.kind,
      body: deleted ? '' : r.message.body,
      mine: r.message.senderId === user.id,
      createdAt: r.message.createdAt.toISOString(),
      request:
        r.message.kind === 'request' && r.startDate
          ? { startDate: r.startDate, endDate: r.endDate }
          : null,
      photo: deleted ? null : chatPhoto(r.message),
      deleted,
    };
  });
  const otherRead = role === 'owner' ? conversation.renterLastReadAt : conversation.ownerLastReadAt;
  return {
    conversation: { ...summary!, unread: 0 },
    messages: chat,
    otherLastReadAt: otherRead?.toISOString() ?? null,
  };
}

/** The chat, if this person is in it and the other person can still receive messages. */
async function conversationToSendIn(user: User, conversationId: number): Promise<Conversation> {
  const conversation = await ownConversation(user, conversationId);
  const otherId = conversation.ownerId === user.id ? conversation.renterId : conversation.ownerId;
  const [other] = await db
    .select({ status: users.status })
    .from(users)
    .where(eq(users.id, otherId));
  if (!other || other.status !== 'active') {
    throw conflict('This person is no longer available on RentSource.', 'recipient_unavailable');
  }
  return conversation;
}

/** Adds a message and, when the owner writes in a listing chat, counts it as their reply. */
async function deliver(
  user: User,
  conversation: Conversation,
  body: string,
  now: Date,
  extra: Parameters<typeof appendMessage>[5] = {},
): Promise<number> {
  return db.transaction(async (tx) => {
    const messageId = await appendMessage(tx, conversation, user.id, body, now, extra);
    if (conversation.listingId && !conversation.isStaff && user.id === conversation.ownerId) {
      await markOwnerResponded(
        tx,
        { ownerId: user.id, listingId: conversation.listingId, renterId: conversation.renterId },
        now,
      );
    }
    return messageId;
  });
}

export async function sendMessage(
  user: User,
  conversationId: number,
  body: string,
): Promise<ChatMessage> {
  const conversation = await conversationToSendIn(user, conversationId);
  const now = new Date();
  const id = await deliver(user, conversation, body, now);
  return {
    id,
    kind: 'text',
    body,
    mine: true,
    createdAt: now.toISOString(),
    request: null,
    photo: null,
    deleted: false,
  };
}

/** Photo files for a chat message: the full image and a small preview. */
const chatPhotoKeys = (key: string) => ({ full: `${key}.webp`, thumb: `${key}-thumb.webp` });

function chatPhoto(
  m: Pick<Message, 'kind' | 'photoKey' | 'photoWidth' | 'photoHeight'>,
): ChatPhoto | null {
  if (m.kind !== 'photo' || !m.photoKey) return null;
  const keys = chatPhotoKeys(m.photoKey);
  return {
    url: storage.publicUrl(keys.full),
    thumbUrl: storage.publicUrl(keys.thumb),
    width: m.photoWidth ?? 0,
    height: m.photoHeight ?? 0,
  };
}

/**
 * A photo in a chat ("show me the scratch", handover photos). Re-encoded like listing photos,
 * which also strips location data. Stored under a random name only the chat's members get.
 */
export async function sendPhoto(
  user: User,
  conversationId: number,
  file: Buffer,
  caption: string,
): Promise<ChatMessage> {
  const conversation = await conversationToSendIn(user, conversationId);
  const processed = await processListingPhoto(file);
  const key = `chat/${randomUUID()}`;
  const keys = chatPhotoKeys(key);
  await storage.put(keys.full, processed.full.data, 'image/webp');
  await storage.put(keys.thumb, processed.thumb.data, 'image/webp');
  const now = new Date();
  const photo = { key, width: processed.full.width, height: processed.full.height };
  const id = await deliver(user, conversation, caption, now, { kind: 'photo', photo });
  return {
    id,
    kind: 'photo',
    body: caption,
    mine: true,
    createdAt: now.toISOString(),
    request: null,
    photo: chatPhoto({
      kind: 'photo',
      photoKey: key,
      photoWidth: photo.width,
      photoHeight: photo.height,
    }),
    deleted: false,
  };
}

/**
 * Unsend: the sender hides their own text or photo within 15 minutes. The other person sees
 * "Message deleted". The content is kept for 30 days so staff can still see it in a report.
 */
export async function deleteMessage(
  user: User,
  conversationId: number,
  messageId: number,
): Promise<void> {
  const conversation = await ownConversation(user, conversationId);
  const [message] = await db
    .select()
    .from(messages)
    .where(and(eq(messages.id, messageId), eq(messages.conversationId, conversation.id)));
  if (!message || message.senderId !== user.id) throw notFound('Message not found.');
  if (message.deletedAt) return;
  if (message.kind === 'request') {
    throw badRequest('Rental requests can’t be unsent. Cancel the request instead.', 'request');
  }
  if (Date.now() - message.createdAt.getTime() > UNSEND_WINDOW_MS) {
    throw badRequest('Messages can only be unsent within 15 minutes.', 'unsend_window');
  }
  await db.update(messages).set({ deletedAt: new Date() }).where(eq(messages.id, message.id));
}

const KEEP_DELETED_MS = 30 * 24 * 60 * 60 * 1000;

/** Wipes the text and photo of messages unsent more than 30 days ago. */
export async function purgeDeletedMessages(): Promise<number> {
  const cutoff = new Date(Date.now() - KEEP_DELETED_MS);
  const old = and(
    lte(messages.deletedAt, cutoff),
    or(isNotNull(messages.photoKey), sql`${messages.body} <> ''`),
  );
  const rows = await db.select({ key: messages.photoKey }).from(messages).where(old);
  for (const { key } of rows) {
    if (!key) continue;
    const keys = chatPhotoKeys(key);
    await storage.delete(keys.full);
    await storage.delete(keys.thumb);
  }
  if (rows.length) await db.update(messages).set({ body: '', photoKey: null }).where(old);
  return rows.length;
}

/** Deletes a person's chat photos (account deletion). */
export async function deleteChatPhotosBy(userId: number): Promise<void> {
  const rows = await db
    .select({ key: messages.photoKey })
    .from(messages)
    .where(and(eq(messages.senderId, userId), isNotNull(messages.photoKey)));
  for (const { key } of rows) {
    const keys = chatPhotoKeys(key!);
    await storage.delete(keys.full);
    await storage.delete(keys.thumb);
  }
  await db
    .update(messages)
    .set({ photoKey: null })
    .where(and(eq(messages.senderId, userId), isNotNull(messages.photoKey)));
}

export async function unreadCount(user: User): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COALESCE(SUM(${unreadFor(user.id)}), 0)` })
    .from(conversations)
    .where(mine(user.id));
  return Number(row?.n ?? 0);
}

export async function emailUnreadMessages(): Promise<number> {
  const cutoff = new Date(Date.now() - EMAIL_DELAY_MS);
  const pending = await db
    .select({ message: messages, conversation: conversations })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(and(isNull(messages.emailedAt), lte(messages.createdAt, cutoff)))
    .orderBy(asc(messages.id))
    .limit(500);
  if (pending.length === 0) return 0;

  const groups = new Map<string, typeof pending>();
  for (const row of pending) {
    const recipientId =
      row.message.senderId === row.conversation.ownerId
        ? row.conversation.renterId
        : row.conversation.ownerId;
    const key = `${row.conversation.id}:${recipientId}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  let sent = 0;
  for (const [key, rows] of groups) {
    const recipientId = Number(key.split(':')[1]);
    const conversation = rows[0]!.conversation;
    const readAt =
      recipientId === conversation.ownerId
        ? conversation.ownerLastReadAt
        : conversation.renterLastReadAt;
    const unread = rows.filter(
      (r) => !r.message.deletedAt && (!readAt || r.message.createdAt > readAt),
    );
    const ids = rows.map((r) => r.message.id);

    try {
      await db.transaction(async (tx) => {
        const [claimed] = await tx
          .update(messages)
          .set({ emailedAt: new Date() })
          .where(and(inArray(messages.id, ids), isNull(messages.emailedAt)));
        if (claimed.affectedRows === 0 || unread.length === 0) return;

        const latest = unread.at(-1)!.message;
        const [[recipient], [sender]] = await Promise.all([
          tx.select().from(users).where(eq(users.id, recipientId)),
          tx.select().from(users).where(eq(users.id, latest.senderId)),
        ]);
        if (!recipient || recipient.status !== 'active' || !sender) return;

        // What the chat is about: a listing (shown with photo, price and parish), a Wanted
        // post, or nothing for staff chats.
        let subjectTitle = STAFF_NAME;
        let listing: EmailListing | undefined;
        if (conversation.listingId) {
          const [row] = await tx
            .select({
              title: listings.title,
              priceCents: listings.priceCents,
              pricePeriod: listings.pricePeriod,
              parish: parishes.name,
            })
            .from(listings)
            .innerJoin(parishes, eq(parishes.id, listings.parishId))
            .where(eq(listings.id, conversation.listingId));
          if (!row) return;
          const cover = (await photosByListing([conversation.listingId])).get(
            conversation.listingId,
          )?.[0];
          subjectTitle = row.title;
          listing = {
            title: row.title,
            price: formatJMD(row.priceCents),
            details: `${PRICE_PERIOD_LABELS[row.pricePeriod]} · ${row.parish}`,
            imageUrl: cover
              ? `${env.APP_URL}${storage.publicUrl(photoKeys(cover.storageKey).full)}`
              : null,
          };
        } else if (conversation.wantedId) {
          const [row] = await tx
            .select({ title: wantedPosts.title })
            .from(wantedPosts)
            .where(eq(wantedPosts.id, conversation.wantedId));
          if (!row) return;
          subjectTitle = row.title;
        } else if (!conversation.isStaff) {
          return;
        }
        if (conversation.isStaff) {
          const fromStaff = latest.senderId === conversation.ownerId;
          await queueEmail(
            tx,
            recipient.email,
            fromStaff ? 'staff_message' : 'staff_reply',
            fromStaff
              ? staffMessageTemplate({
                  recipientName: recipient.fullName.split(' ')[0] ?? recipient.fullName,
                  count: unread.length,
                  latest: messagePreview(latest.kind, latest.body),
                  url: `${env.APP_URL}/messages/${conversation.id}`,
                })
              : staffReplyTemplate({
                  senderName: publicDisplayName(sender.fullName),
                  latest: messagePreview(latest.kind, latest.body),
                  url: `${env.APP_URL}/messages/${conversation.id}`,
                }),
          );
          sent++;
          return;
        }
        await queueEmail(
          tx,
          recipient.email,
          'new_message',
          newMessageTemplate({
            recipientName: recipient.fullName.split(' ')[0] ?? recipient.fullName,
            senderName: publicDisplayName(sender.fullName),
            listingTitle: subjectTitle,
            listing,
            count: unread.length,
            latest: messagePreview(latest.kind, latest.body),
            url: `${env.APP_URL}/messages/${conversation.id}`,
          }),
        );
        sent++;
      });
    } catch (error) {
      logger.error(
        { err: error, conversationId: conversation.id },
        'Failed to email unread messages',
      );
    }
  }
  if (sent > 0) kickOutbox();
  return sent;
}
