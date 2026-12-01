import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { formatDate, type OwnerListing } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { ListingForm } from '@/features/my-listings/ListingForm';
import { PhotoManager } from '@/features/my-listings/PhotoManager';
import { PromotionBadges } from '@/features/my-listings/PromotionBadges';
import { StatusBadge } from '@/features/my-listings/StatusBadge';
import {
  useDeleteListing,
  useListingAction,
  useMyListing,
  useUpdateListing,
} from '@/features/my-listings/hooks';
import { NotFoundPage } from '@/pages/NotFoundPage';
import type { CreatedState } from './NewListingPage';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Container } from '@/components/ui/Container';

export function EditListingPage() {
  const id = Number(useParams().id);
  const { data: listing, isPending, isError } = useMyListing(id);

  if (!Number.isInteger(id) || isError) return <NotFoundPage />;
  if (isPending) return <PageSpinner />;

  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader
        before={<BackLink to="/my/listings">My listings</BackLink>}
        title={listing.title}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={listing.status} />
            <PromotionBadges promotions={listing.promotions} />
          </span>
        }
      />

      <StatusPanel listing={listing} />

      <section className="mt-6 rounded-2xl bg-surface p-5 sm:p-8">
        <PhotoManager listing={listing} />
      </section>

      <EditDetails listing={listing} />
    </Container>
  );
}

/** What state the listing is in, and the one action that moves it forward. */
function StatusPanel({ listing }: { listing: OwnerListing }) {
  const created = useLocation().state as CreatedState | null;
  const action = useListingAction(listing.id);
  const remove = useDeleteListing();
  const navigate = useNavigate();
  const canSubmit = listing.status === 'draft' || listing.status === 'rejected';
  const canDelete =
    ['draft', 'pending_review', 'rejected'].includes(listing.status) && !listing.activatedAt;

  const handleDelete = () => {
    if (!window.confirm('Delete this listing and its photos? This cannot be undone.')) return;
    remove.mutate(listing.id, { onSuccess: () => navigate('/my/listings', { replace: true }) });
  };

  return (
    <div className="mt-6 space-y-3">
      {created?.created && (
        <Alert tone="success">
          {created.submitted
            ? 'Listing created and submitted for review. We will email you when it is approved.'
            : 'Listing saved as a draft. Submit it for review when you are ready.'}
        </Alert>
      )}
      {created && created.failedPhotos.length > 0 && (
        <Alert tone="error">
          Some photos couldn't be uploaded. Try adding them again below:
          <ul className="mt-1 list-disc pl-5">
            {created.failedPhotos.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Alert>
      )}
      {listing.moderationReason && (
        <Alert
          tone={listing.status === 'suspended' ? 'error' : 'warning'}
          title={listing.status === 'suspended' ? 'Suspended' : 'Changes needed'}
        >
          {listing.moderationReason}
        </Alert>
      )}
      {action.error && <Alert tone="error">{action.error.message}</Alert>}
      {remove.error && <Alert tone="error">{remove.error.message}</Alert>}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4">
        <p className="mr-auto text-sm text-subtle">
          {listing.status === 'active' && listing.expiresAt && (
            <>
              Live until <strong className="text-ink">{formatDate(listing.expiresAt)}</strong>.
            </>
          )}
          {listing.status === 'pending_review' &&
            'In review. We will email you when it is approved.'}
          {listing.status === 'pending_payment' &&
            'Approved. Choose a listing period to publish it.'}
          {listing.status === 'paused' && 'Paused: hidden from renters.'}
          {listing.status === 'expired' && 'Expired: no longer visible to renters.'}
          {canSubmit &&
            (listing.photos.length
              ? 'When you are happy with it, submit it for review.'
              : 'Add at least one photo to submit.')}
        </p>
        <ButtonLink to={`/listings/${listing.slug}`} variant="ghost">
          Preview
        </ButtonLink>
        {canSubmit && (
          <Button
            onClick={() => action.mutate('submit')}
            loading={action.isPending}
            disabled={listing.photos.length === 0}
          >
            Submit for review
          </Button>
        )}
        {listing.status === 'pending_payment' && (
          <ButtonLink to={`/my/listings/${listing.id}/checkout`}>Publish</ButtonLink>
        )}
        {listing.status === 'expired' && (
          <ButtonLink to={`/my/listings/${listing.id}/checkout`}>Renew</ButtonLink>
        )}
        {(listing.status === 'active' || listing.status === 'paused') && (
          <ButtonLink to={`/my/listings/${listing.id}/checkout`} variant="secondary">
            Renew or promote
          </ButtonLink>
        )}
        {listing.status === 'active' && (
          <Button
            variant="secondary"
            onClick={() => action.mutate('pause')}
            loading={action.isPending}
          >
            Pause
          </Button>
        )}
        {listing.status === 'paused' && (
          <Button onClick={() => action.mutate('resume')} loading={action.isPending}>
            Resume
          </Button>
        )}
        {canDelete && (
          <Button
            variant="ghost"
            className="!text-danger"
            onClick={handleDelete}
            loading={remove.isPending}
          >
            Delete
          </Button>
        )}
      </div>
    </div>
  );
}

function EditDetails({ listing }: { listing: OwnerListing }) {
  const update = useUpdateListing(listing.id);
  const [saved, setSaved] = useState(false);

  if (listing.status === 'suspended') return null;

  return (
    <section className="mt-6 rounded-2xl bg-surface p-5 sm:p-8">
      <h2 className="mb-6 text-lg font-semibold">Details</h2>
      {saved && (
        <Alert tone="success" className="mb-6">
          Changes saved.
        </Alert>
      )}
      <ListingForm
        key={listing.updatedAt}
        listing={listing}
        submitLabel="Save changes"
        pending={update.isPending}
        onSubmit={async (input) => {
          setSaved(false);
          await update.mutateAsync(input);
          setSaved(true);
        }}
      />
    </section>
  );
}
