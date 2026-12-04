import { LISTING_STATUS_LABELS, type ListingStatus } from '@rentsource/shared';

/** Ribbon colour per status: green live, gold waiting, slate off, coral/red needs action. */
const BAND: Record<ListingStatus, string> = {
  active: 'bg-[#117e74] text-white',
  pending_review: 'bg-gold-500 text-[#1a1300]',
  pending_payment: 'bg-gold-500 text-[#1a1300]',
  draft: 'bg-[#334155] text-white',
  paused: 'bg-[#64748b] text-white',
  expired: 'bg-accent-600 text-white',
  rejected: 'bg-accent-600 text-white',
  suspended: 'bg-[#b42318] text-white',
};

/**
 * The listing's status as a diagonal ribbon across the top-right corner of its photo
 * (My listings), like a sale sticker, so it's clear at a glance which listings are live.
 * The photo box clips the ribbon's ends.
 */
export function ListingStatusPhotoLabel({ status }: { status: ListingStatus }) {
  return (
    <span
      className={`pointer-events-none absolute -right-9 top-5 w-36 rotate-45 py-1 text-center text-[0.6875rem] font-bold uppercase tracking-[0.08em] shadow-[0_2px_6px_rgba(0,0,0,0.25)] ${BAND[status]}`}
    >
      {LISTING_STATUS_LABELS[status]}
    </span>
  );
}
