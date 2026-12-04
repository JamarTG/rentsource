import { LISTING_STATUS_LABELS, type ListingStatus } from '@rentsource/shared';

/** Band colour per status: green live, gold waiting, slate off, coral/red needs action. */
const BAND: Record<ListingStatus, string> = {
  active: 'bg-[#117e74]/75 text-white',
  pending_review: 'bg-gold-500/75 text-[#1a1300]',
  pending_payment: 'bg-gold-500/75 text-[#1a1300]',
  draft: 'bg-[#334155]/75 text-white',
  paused: 'bg-[#64748b]/75 text-white',
  expired: 'bg-accent-600/75 text-white',
  rejected: 'bg-accent-600/75 text-white',
  suspended: 'bg-[#b42318]/75 text-white',
};

/**
 * The listing's status as a solid band across the bottom of its photo (My listings), unlike
 * any other label on the site, so it's clear at a glance which listings are live.
 */
export function ListingStatusPhotoLabel({ status }: { status: ListingStatus }) {
  return (
    <span
      className={`pointer-events-none absolute inset-x-0 bottom-0 py-1.5 backdrop-blur-sm text-center text-xs font-bold uppercase tracking-[0.08em] ${BAND[status]}`}
    >
      {LISTING_STATUS_LABELS[status]}
    </span>
  );
}
