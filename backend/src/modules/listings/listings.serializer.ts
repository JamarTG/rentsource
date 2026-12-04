import {
  STALE_OWNER_DAYS,
  type ListingPhoto,
  type ListingPromotion,
  type ListingSummary,
  type OwnerListing,
  type PromotionType,
} from '@rentsource/shared';
import type { Listing, ListingPhotoRow } from '../../db/schema/index.js';
import { storage } from '../../lib/storage.js';

export function photoKeys(storageKey: string) {
  return { full: `${storageKey}.webp`, thumb: `${storageKey}-thumb.webp` };
}

export function toPhoto(row: ListingPhotoRow): ListingPhoto {
  const keys = photoKeys(row.storageKey);
  return {
    id: row.id,
    url: storage.publicUrl(keys.full),
    thumbUrl: storage.publicUrl(keys.thumb),
    width: row.width,
    height: row.height,
  };
}

/** "Jamari McFarlane" -> "Jamari M." Public pages never show full names. */
/** Name left on an account after its owner deleted it. Shown as is, never shortened. */
export const DELETED_USER_NAME = 'Deleted user';

export function publicDisplayName(fullName: string): string {
  if (fullName === DELETED_USER_NAME) return fullName;
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0] ?? '';
  const lastInitial = parts.length > 1 ? `${parts.at(-1)!.charAt(0).toUpperCase()}.` : '';
  return [first, lastInitial].filter(Boolean).join(' ');
}

export interface SummaryRow {
  id: number;
  slug: string;
  title: string;
  priceCents: number;
  pricePeriod: Listing['pricePeriod'];
  availabilityStatus: Listing['availabilityStatus'];
  activatedAt: Date | null;
  deliveryAvailable: boolean;
  deliveryFeeCents: number | null;
  availableFrom: string | null;
  parishSlug: string;
  parishName: string;
  /** Omitted where it isn't needed (the owner's own views): treated as active. */
  ownerLastActiveAt?: Date;
}

/** The owner's last-active date once they've been away STALE_OWNER_DAYS; otherwise null. */
export function ownerInactiveSince(lastActiveAt: Date | undefined): string | null {
  if (!lastActiveAt) return null;
  const away = Date.now() - lastActiveAt.getTime() > STALE_OWNER_DAYS * 86_400_000;
  return away ? lastActiveAt.toISOString() : null;
}

export function toSummary(
  row: SummaryRow,
  photos: ListingPhotoRow[] = [],
  promotion: PromotionType | null = null,
): ListingSummary {
  const cover = photos[0];
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    priceCents: row.priceCents,
    pricePeriod: row.pricePeriod,
    parish: { slug: row.parishSlug, name: row.parishName },
    availabilityStatus: row.availabilityStatus,
    photo: cover ? toPhoto(cover) : null,
    photos: photos.map(toPhoto),
    publishedAt: row.activatedAt?.toISOString() ?? null,
    promotion,
    deliveryAvailable: row.deliveryAvailable,
    deliveryFeeCents: row.deliveryAvailable ? row.deliveryFeeCents : null,
    ownerInactiveSince: ownerInactiveSince(row.ownerLastActiveAt),
    availableFrom: row.availabilityStatus === 'unavailable' ? row.availableFrom : null,
  };
}

export function toOwnerListing(
  row: Listing,
  photos: ListingPhotoRow[],
  promotions: ListingPromotion[] = [],
): OwnerListing {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    categoryId: row.categoryId,
    parishId: row.parishId,
    priceCents: row.priceCents,
    pricePeriod: row.pricePeriod,
    pickupAvailable: row.pickupAvailable,
    deliveryAvailable: row.deliveryAvailable,
    deliveryNotes: row.deliveryNotes,
    deliveryFeeCents: row.deliveryFeeCents,
    availabilityStatus: row.availabilityStatus,
    availabilityUpdatedAt: row.availabilityUpdatedAt.toISOString(),
    availableFrom: row.availableFrom,
    conditions: row.conditions,
    status: row.status,
    moderationReason: row.moderationReason,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    activatedAt: row.activatedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    photos: photos.map(toPhoto),
    promotions,
  };
}
