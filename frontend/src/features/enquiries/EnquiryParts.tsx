import type React from 'react';
import { Link } from 'react-router';
import {
  ENQUIRY_STATUS_LABELS,
  FULFILMENT_LABELS,
  SENT_STATUS_LABELS,
  formatDayRange,
  type EnquiryStatus,
  type Fulfilment,
} from '@rentsource/shared';
import { Tag, type TagTone } from '@/components/ui/Tag';

const STATUS_TONES: Record<EnquiryStatus, TagTone> = {
  new: 'attention',
  replied: 'positive',
  closed: 'neutral',
};

export function EnquiryStatusTag({
  status,
  view,
}: {
  status: EnquiryStatus;
  view: 'owner' | 'renter';
}) {
  const labels = view === 'owner' ? ENQUIRY_STATUS_LABELS : SENT_STATUS_LABELS;
  return <Tag tone={STATUS_TONES[status]}>{labels[status]}</Tag>;
}

/** Thumbnail + title of the listing a request is about. */
export function EnquiryListing({
  listing,
}: {
  listing: { slug: string; title: string; thumbUrl: string | null };
}) {
  return (
    <Link to={`/listings/${listing.slug}`} className="group flex min-w-0 items-center gap-3">
      {listing.thumbUrl ? (
        <img src={listing.thumbUrl} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="size-14 shrink-0 rounded-lg bg-surface" />
      )}
      <span className="truncate font-semibold group-hover:underline">{listing.title}</span>
    </Link>
  );
}

/** Dates and handover, as label/value pairs. */
export function EnquiryFacts({
  startDate,
  endDate,
  fulfilment,
  extra = [],
}: {
  startDate: string;
  endDate: string | null;
  fulfilment: Fulfilment;
  extra?: [string, React.ReactNode][];
}) {
  const rows: [string, React.ReactNode][] = [
    ['Dates', formatDayRange(startDate, endDate)],
    ['Handover', FULFILMENT_LABELS[fulfilment]],
    ...extra,
  ];
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-subtle">{label}</dt>
          <dd className="min-w-0 break-words font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EnquiryMessage({ children }: { children: string }) {
  return <p className="whitespace-pre-line rounded-xl bg-surface px-4 py-3 text-sm">{children}</p>;
}
