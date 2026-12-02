import { useState } from 'react';
import { Link } from 'react-router';
import { formatDate } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Spinner } from '@/components/ui/Spinner';
import { StatusBadge } from '@/features/my-listings/StatusBadge';
import { useAdminListing, useModerate } from './hooks';
import { PromotePanel } from './PromotePanel';

type ReasonAction = 'reject' | 'suspend';

const DIALOGS: Record<ReasonAction, { title: string; confirm: string; reason: string }> = {
  reject: {
    title: 'Reject this listing?',
    confirm: 'Reject listing',
    reason: 'What should the owner change? (emailed to them)',
  },
  suspend: {
    title: 'Take this listing down?',
    confirm: 'Suspend listing',
    reason: 'Reason (emailed to the owner)',
  },
};

/**
 * What staff see on a listing page instead of the renter actions (message, contact,
 * request): who owns it, its status, and the moderation and promotion controls.
 */
export function AdminListingPanel({ listingId }: { listingId: number }) {
  const { data: listing, isPending, isError } = useAdminListing(listingId, true);
  const moderate = useModerate();
  const [asking, setAsking] = useState<ReasonAction | null>(null);

  if (isPending) return <Spinner className="size-5 text-ink" />;
  if (isError) return <Alert tone="error">Moderation details couldn't be loaded.</Alert>;

  const { owner, status } = listing;
  const canSuspend = !['draft', 'rejected', 'suspended'].includes(status);
  const close = () => {
    setAsking(null);
    moderate.reset();
  };

  return (
    <section aria-labelledby="moderation-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="moderation-heading" className="text-base font-bold">
          Moderation
        </h2>
        <StatusBadge status={status} />
      </div>

      <dl className="mt-3 space-y-2 text-sm">
        <div>
          <dt className="text-subtle">Owner</dt>
          <dd className="truncate">
            <Link
              to={`/admin/users/${owner.id}`}
              title={owner.fullName}
              className="font-semibold hover:underline"
            >
              {owner.fullName}
            </Link>
            {owner.status === 'suspended' && <span className="text-danger"> · banned</span>}
            <span className="block truncate text-subtle">{owner.email}</span>
          </dd>
        </div>
        {(listing.submittedAt || listing.expiresAt) && (
          <div>
            <dt className="text-subtle">Dates</dt>
            <dd>
              {listing.submittedAt && <>Submitted {formatDate(listing.submittedAt)}</>}
              {listing.submittedAt && listing.expiresAt && ' · '}
              {listing.expiresAt && <>Expires {formatDate(listing.expiresAt)}</>}
            </dd>
          </div>
        )}
        {listing.moderationReason && (
          <div>
            <dt className="text-subtle">Reason on file</dt>
            <dd>{listing.moderationReason}</dd>
          </div>
        )}
      </dl>

      {moderate.error && !asking && (
        <Alert tone="error" className="mt-3">
          {moderate.error.message}
        </Alert>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {status === 'pending_review' && (
          <>
            <Button
              loading={moderate.isPending}
              onClick={() => moderate.mutate({ id: listing.id, decision: { action: 'approve' } })}
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              disabled={moderate.isPending}
              onClick={() => setAsking('reject')}
            >
              Reject
            </Button>
          </>
        )}
        {status === 'suspended' && (
          <Button
            variant="secondary"
            loading={moderate.isPending}
            onClick={() => moderate.mutate({ id: listing.id, decision: { action: 'reinstate' } })}
          >
            Reinstate
          </Button>
        )}
        {canSuspend && status !== 'pending_review' && (
          <Button variant="danger" onClick={() => setAsking('suspend')}>
            Suspend
          </Button>
        )}
      </div>

      {status === 'active' && <PromotePanel listing={listing} />}

      {asking && (
        <ConfirmDialog
          open
          title={DIALOGS[asking].title}
          confirmLabel={DIALOGS[asking].confirm}
          tone="danger"
          reasonLabel={DIALOGS[asking].reason}
          minReasonLength={10}
          loading={moderate.isPending}
          error={moderate.error?.message}
          onClose={close}
          onConfirm={(reason) =>
            moderate.mutate(
              { id: listing.id, decision: { action: asking, reason } },
              { onSuccess: () => setAsking(null) },
            )
          }
        >
          {asking === 'reject'
            ? "It won't go live. The owner can fix it and send it again."
            : 'It will be hidden from renters straight away.'}
        </ConfirmDialog>
      )}
    </section>
  );
}
