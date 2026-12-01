import { eq } from 'drizzle-orm';
import type { ContactMethod, ContactSettings, ListingContact } from '@rentsource/shared';
import { contactSettingsSchema } from '@rentsource/shared';
import type { z } from 'zod';
import { db } from '../../db/client.js';
import { ownerContactSettings, type User } from '../../db/schema/index.js';
import { publicDisplayName } from './listings.serializer.js';

const DEFAULTS: ContactSettings = {
  showEmail: true,
  phoneNumber: null,
  showPhone: false,
  whatsappNumber: null,
  showWhatsapp: false,
};

export async function getContactSettings(userId: number): Promise<ContactSettings> {
  const [row] = await db
    .select()
    .from(ownerContactSettings)
    .where(eq(ownerContactSettings.userId, userId))
    .limit(1);
  if (!row) return { ...DEFAULTS };
  return {
    showEmail: row.showEmail,
    phoneNumber: row.phoneNumber,
    showPhone: row.showPhone,
    whatsappNumber: row.whatsappNumber,
    showWhatsapp: row.showWhatsapp,
  };
}

export async function saveContactSettings(
  userId: number,
  settings: z.output<typeof contactSettingsSchema>,
): Promise<ContactSettings> {
  await db
    .insert(ownerContactSettings)
    .values({ userId, ...settings })
    .onDuplicateKeyUpdate({ set: settings });
  return getContactSettings(userId);
}

/** Jamaican numbers written locally (e.g. 876-555-1234) get the +1 country code for wa.me. */
export function whatsappUrl(number: string): string | null {
  let digits = number.replace(/\D/g, '');
  if (digits.length === 7) digits = `1876${digits}`;
  else if (digits.length === 10) digits = `1${digits}`;
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
}

/** The methods an owner has switched on, in the order they're shown (WhatsApp first). */
export function availableContactMethods(settings: ContactSettings): ContactMethod[] {
  const methods: ContactMethod[] = [];
  if (settings.showWhatsapp && settings.whatsappNumber) methods.push('whatsapp');
  if (settings.showPhone && settings.phoneNumber) methods.push('phone');
  if (settings.showEmail) methods.push('email');
  return methods;
}

/** What a signed-in visitor sees: only the methods the owner chose to share. */
export async function getListingContact(
  owner: Pick<User, 'id' | 'fullName' | 'email'>,
): Promise<ListingContact> {
  const settings = await getContactSettings(owner.id);
  const methods = availableContactMethods(settings);
  return {
    ownerName: publicDisplayName(owner.fullName),
    email: methods.includes('email') ? owner.email : null,
    phone: methods.includes('phone') ? settings.phoneNumber : null,
    whatsappNumber: methods.includes('whatsapp') ? settings.whatsappNumber : null,
    whatsappUrl: methods.includes('whatsapp') ? whatsappUrl(settings.whatsappNumber!) : null,
  };
}
