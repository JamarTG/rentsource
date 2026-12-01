import { boolean, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { ref, timestamps } from './_columns.js';
import { users } from './users.js';

/**
 * How an owner wants renters to reach them. Shown only to signed-in users, and only the
 * methods the owner switched on. A missing row means the defaults (email only).
 */
export const ownerContactSettings = mysqlTable('owner_contact_settings', {
  userId: ref('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  showEmail: boolean('show_email').notNull().default(true),
  phoneNumber: varchar('phone_number', { length: 32 }),
  showPhone: boolean('show_phone').notNull().default(false),
  whatsappNumber: varchar('whatsapp_number', { length: 32 }),
  showWhatsapp: boolean('show_whatsapp').notNull().default(false),
  ...timestamps,
});

export type OwnerContactSettingsRow = typeof ownerContactSettings.$inferSelect;
