import {
  boolean,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { enquiries } from './enquiries.js';
import { listings } from './listings.js';
import { users } from './users.js';
import { wantedPosts } from './wanted.js';

export const conversations = mysqlTable(
  'conversations',
  {
    id: id(),
    listingId: ref('listing_id').references(() => listings.id, { onDelete: 'cascade' }),
    wantedId: ref('wanted_id').references(() => wantedPosts.id, { onDelete: 'cascade' }),
    ownerId: ref('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    renterId: ref('renter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /**
     * A chat a staff member started with a user (no listing or Wanted post). The admin is in
     * `ownerId`, the user in `renterId`; the user sees it as "RentSource team".
     */
    isStaff: boolean('is_staff').notNull().default(false),
    lastMessageAt: utcDatetime('last_message_at').notNull(),
    ownerLastReadAt: utcDatetime('owner_last_read_at'),
    renterLastReadAt: utcDatetime('renter_last_read_at'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('conversations_listing_renter_uq').on(t.listingId, t.renterId),
    uniqueIndex('conversations_wanted_owner_uq').on(t.wantedId, t.ownerId),
    index('conversations_owner_idx').on(t.ownerId, t.lastMessageAt),
    index('conversations_renter_idx').on(t.renterId, t.lastMessageAt),
  ],
);

export const messages = mysqlTable(
  'messages',
  {
    id: id(),
    conversationId: ref('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: ref('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: mysqlEnum('kind', ['text', 'request', 'photo']).notNull().default('text'),
    /** The text; for a photo, its optional caption (may be empty). */
    body: text('body').notNull(),
    /** Photo messages: storage key (without extension) and size of the full image. */
    photoKey: varchar('photo_key', { length: 80 }),
    photoWidth: int('photo_width'),
    photoHeight: int('photo_height'),
    enquiryId: ref('enquiry_id').references(() => enquiries.id, { onDelete: 'set null' }),
    emailedAt: utcDatetime('emailed_at'),
    /**
     * When the sender unsent it. The text and photo are kept for staff (reports) for 30 days,
     * then wiped by a job.
     */
    deletedAt: utcDatetime('deleted_at'),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index('messages_conversation_idx').on(t.conversationId, t.id),
    index('messages_email_idx').on(t.emailedAt, t.createdAt),
  ],
);

export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
