import { formatDate, type OwnerListing } from '@rentsource/shared';

const PROMOTION_NAMES = { featured: 'Featured', boost: 'Boosted' } as const;

const TONE = {
  good: 'text-brand-strong',
  plain: 'text-ink',
  bad: 'text-danger',
} as const;

/** The owner's view of where a listing stands: one bold word, then what it means. */
function describe(listing: OwnerListing): {
  word: string;
  detail: string | null;
  tone: keyof typeof TONE;
} {
  switch (listing.status) {
    case 'draft':
      return {
        word: 'Draft',
        detail: listing.photos.length ? 'ready to submit for review' : 'add photos, then submit',
        tone: 'plain',
      };
    case 'pending_review':
      return { word: 'In review', detail: "we'll email you", tone: 'plain' };
    case 'pending_payment':
      return { word: 'Approved', detail: 'going live', tone: 'good' };
    case 'active':
      return {
        word: 'Live',
        detail: listing.expiresAt ? `until ${formatDate(listing.expiresAt)}` : null,
        tone: 'good',
      };
    case 'paused':
      return { word: 'Paused', detail: 'hidden from renters', tone: 'plain' };
    case 'expired':
      return { word: 'Expired', detail: 'renew free to show it again', tone: 'plain' };
    case 'rejected':
      return { word: 'Changes needed', detail: 'see the note below', tone: 'bad' };
    case 'suspended':
      return { word: 'Suspended', detail: 'see the note below', tone: 'bad' };
  }
}

/**
 * Status as plain text, eBay-style: "Live · until 9 Jan · Featured until 7 Dec".
 * Used on the owner's own listing cards and edit page (admins keep the status tags).
 */
export function ListingStatusLine({
  listing,
  className = '',
}: {
  listing: OwnerListing;
  className?: string;
}) {
  const { word, detail, tone } = describe(listing);
  const promotions = listing.promotions.map(
    (p) =>
      `${PROMOTION_NAMES[p.type]} ${p.isActive ? 'until' : 'from'} ${formatDate(
        p.isActive ? p.endsAt : p.startsAt,
      )}`,
  );
  return (
    <p className={`text-[0.8125rem] text-subtle ${className}`}>
      <strong className={`font-semibold ${TONE[tone]}`}>{word}</strong>
      {[detail, ...promotions].filter(Boolean).map((part) => (
        <span key={part}> · {part}</span>
      ))}
    </p>
  );
}
