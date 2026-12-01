import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  formatDate,
  formatJMD,
  LISTING_STATUS_LABELS,
  PRICE_PERIOD_LABELS,
  type AdminListing,
  type ListingStatus,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageSpinner } from '@/components/ui/Spinner';
import { useAdminListings, useModerate } from '@/features/admin/hooks';
import { Pagination } from '@/features/listings/SearchFilters';
import { StatusBadge } from '@/features/my-listings/StatusBadge';

const TABS: ListingStatus[] = [
  'pending_review',
  'active',
  'pending_payment',
  'paused',
  'rejected',
  'suspended',
  'expired',
];

export function AdminListingsPage() {
  const [params, setParams] = useSearchParams();
  const status = (TABS.find((t) => t === params.get('status')) ??
    'pending_review') as ListingStatus;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, isPending, isError } = useAdminListings(status, page);

  return (
    <Container className="py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight">Listing moderation</h1>
      <p className="mt-1 text-subtle">
        Approve new listings and take down anything inappropriate or misleading.
      </p>

      <div
        className="-mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
        role="tablist"
      >
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={tab === status}
            onClick={() => setParams({ status: tab })}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium ${tab === status ? 'border-ink font-semibold text-ink' : 'border-transparent text-subtle hover:text-ink'}`}
          >
            {LISTING_STATUS_LABELS[tab]}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {isPending && <PageSpinner />}
        {isError && <Alert tone="error">Couldn't load listings.</Alert>}
        {data?.items.length === 0 && <p className="py-10 text-center text-subtle">Nothing here.</p>}
        <ul className="space-y-4">
          {data?.items.map((listing) => (
            <ModerationCard key={listing.id} listing={listing} />
          ))}
        </ul>
        {data && (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => setParams({ status, page: String(p) })}
          />
        )}
      </div>
    </Container>
  );
}

function ModerationCard({ listing }: { listing: AdminListing }) {
  const moderate = useModerate();
  const [mode, setMode] = useState<'reject' | 'suspend' | null>(null);
  const [reason, setReason] = useState('');

  const decide = (decision: Parameters<typeof moderate.mutate>[0]['decision']) =>
    moderate.mutate(
      { id: listing.id, decision },
      {
        onSuccess: () => {
          setMode(null);
          setReason('');
        },
      },
    );

  const canSuspend = !['draft', 'rejected', 'suspended'].includes(listing.status);

  return (
    <li className="rounded-xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex shrink-0 gap-2 overflow-x-auto sm:w-64 sm:flex-wrap">
          {listing.photos.slice(0, 4).map((photo) => (
            <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer">
              <img src={photo.thumbUrl} alt="" className="h-20 w-24 rounded object-cover" />
            </a>
          ))}
        </div>
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={listing.status} />
            <span className="text-subtle">
              {listing.categoryName} · {listing.parishName}
              {listing.area ? `, ${listing.area}` : ''}
            </span>
          </div>
          <Link
            to={`/listings/${listing.slug}`}
            className="block text-base font-semibold hover:underline"
          >
            {listing.title}
          </Link>
          <p>
            {formatJMD(listing.priceCents)} {PRICE_PERIOD_LABELS[listing.pricePeriod]}
          </p>
          <p className="line-clamp-3 whitespace-pre-line text-subtle">{listing.description}</p>
          <p className="text-subtle">
            Owner: <strong className="text-ink">{listing.owner.fullName}</strong> (
            {listing.owner.email})
            {listing.owner.status === 'suspended' && (
              <span className="text-danger"> · account suspended</span>
            )}
          </p>
          <p className="text-subtle">
            {listing.submittedAt && <>Submitted {formatDate(listing.submittedAt)}</>}
            {listing.expiresAt && <> · Expires {formatDate(listing.expiresAt)}</>}
          </p>
          {listing.moderationReason && (
            <p className="text-subtle">Reason on file: {listing.moderationReason}</p>
          )}
        </div>
      </div>

      {moderate.error && (
        <Alert tone="error" className="mt-3">
          {moderate.error.message}
        </Alert>
      )}

      {mode ? (
        <div className="mt-4 space-y-2">
          <label htmlFor={`reason-${listing.id}`} className="block text-sm font-medium">
            {mode === 'reject'
              ? 'What needs to change? (sent to the owner)'
              : 'Why is it being taken down? (sent to the owner)'}
          </label>
          <textarea
            id={`reason-${listing.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            className="block w-full rounded-lg border border-ink/25 px-3 py-2 focus:border-ink focus:outline-none"
          />
          <div className="flex gap-2">
            <Button
              variant={mode === 'suspend' ? 'danger' : 'primary'}
              loading={moderate.isPending}
              disabled={reason.trim().length < 10}
              onClick={() => decide({ action: mode, reason: reason.trim() })}
            >
              {mode === 'reject' ? 'Send back for changes' : 'Suspend listing'}
            </Button>
            <Button variant="ghost" onClick={() => setMode(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {listing.status === 'pending_review' && (
            <>
              <Button onClick={() => decide({ action: 'approve' })} loading={moderate.isPending}>
                Approve
              </Button>
              <Button variant="secondary" onClick={() => setMode('reject')}>
                Request changes
              </Button>
            </>
          )}
          {listing.status === 'suspended' && (
            <Button
              variant="secondary"
              onClick={() => decide({ action: 'reinstate' })}
              loading={moderate.isPending}
            >
              Reinstate
            </Button>
          )}
          {canSuspend && (
            <Button variant="ghost" className="!text-danger" onClick={() => setMode('suspend')}>
              Suspend
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
