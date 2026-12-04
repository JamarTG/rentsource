import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { OwnerListing } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { FlaggedNotice, flaggedProblems } from '@/features/my-listings/FlaggedNotice';
import { ListingForm } from '@/features/my-listings/ListingForm';
import { PhotoManager } from '@/features/my-listings/PhotoManager';
import { ListingStatusLine } from '@/features/my-listings/ListingStatusLine';
import {
  useDeleteListing,
  useListingAction,
  useMyListing,
  useSubmitListing,
  useUpdateListing,
} from '@/features/my-listings/hooks';
import type { ListingInput } from '@rentsource/shared';
import { usePaymentsEnabled } from '@/features/payments/hooks';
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
        description={<ListingStatusLine listing={listing} className="!text-sm" />}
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
  const submit = useSubmitListing(listing.id);
  // What the automatic check found: from submitting here, or from creating it on the last page.
  const problems =
    flaggedProblems(submit.error) ??
    (!submit.isSuccess && canSubmitStatus(listing) ? (created?.flagged ?? null) : null);
  const paymentsEnabled = usePaymentsEnabled();
  const remove = useDeleteListing();
  const navigate = useNavigate();
  const canSubmit = canSubmitStatus(listing);
  const canDelete =
    ['draft', 'pending_review', 'rejected'].includes(listing.status) && !listing.activatedAt;

  const handleDelete = () => {
    if (!window.confirm('Delete this listing and its photos? This cannot be undone.')) return;
    remove.mutate(listing.id, { onSuccess: () => navigate('/my/listings', { replace: true }) });
  };

  return (
    <div className="mt-6 space-y-3">
      {(created?.created || submit.isSuccess) && !problems && (
        <Alert tone="success">
          {listing.status === 'active'
            ? 'Your listing is live. Renters can find it now.'
            : listing.status === 'pending_review'
              ? "Sent for a person to check. It's hidden until they approve it, and we'll email you when it's live."
              : 'Listing saved as a draft. Submit it when you are ready.'}
        </Alert>
      )}
      {problems && (
        <FlaggedNotice
          problems={problems}
          sending={submit.isPending}
          onSendAnyway={() => submit.mutate(true)}
        />
      )}
      {submit.error && !flaggedProblems(submit.error) && (
        <Alert tone="error">{submit.error.message}</Alert>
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

      <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl bg-surface p-4">
        <ButtonLink to={`/listings/${listing.slug}`} variant="ghost">
          Preview
        </ButtonLink>
        {canSubmit && (
          <Button
            onClick={() => submit.mutate(false)}
            loading={submit.isPending}
            disabled={listing.photos.length === 0}
          >
            Submit
          </Button>
        )}
        {(listing.status === 'expired' ||
          listing.status === 'active' ||
          listing.status === 'paused') && (
          <Button
            variant={listing.status === 'expired' ? 'primary' : 'secondary'}
            onClick={() => action.mutate('renew')}
            loading={action.isPending && action.variables === 'renew'}
            title="Free: keeps it up for another period from today"
          >
            Renew for free
          </Button>
        )}
        {paymentsEnabled && (listing.status === 'active' || listing.status === 'paused') && (
          <ButtonLink to={`/my/listings/${listing.id}/checkout`} variant="secondary">
            Promote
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

function canSubmitStatus(listing: OwnerListing) {
  return listing.status === 'draft' || listing.status === 'rejected';
}

function EditDetails({ listing }: { listing: OwnerListing }) {
  const update = useUpdateListing(listing.id);
  const [saved, setSaved] = useState(false);
  // The edit the automatic check flagged, kept so it can be sent for a check as it is.
  const [flagged, setFlagged] = useState<ListingInput | null>(null);
  const problems = flagged ? flaggedProblems(update.error) : null;

  if (listing.status === 'suspended') return null;

  return (
    <section className="mt-6 rounded-2xl bg-surface p-5 sm:p-8">
      <h2 className="mb-6 text-lg font-semibold">Details</h2>
      {saved && (
        <Alert tone="success" className="mb-6">
          {listing.status === 'pending_review'
            ? "Changes sent for a person to check. It's hidden until they approve it."
            : 'Changes saved.'}
        </Alert>
      )}
      <ListingForm
        key={listing.updatedAt}
        listing={listing}
        submitLabel="Save changes"
        pending={update.isPending}
        onSubmit={async (input) => {
          setSaved(false);
          setFlagged(null);
          try {
            await update.mutateAsync({ input });
          } catch (error) {
            if (flaggedProblems(error)) setFlagged(input);
            throw error; // the form shows each problem under its field
          }
          setSaved(true);
        }}
      />
      {problems && flagged && (
        <FlaggedNotice
          className="mt-6"
          problems={problems}
          sending={update.isPending}
          onSendAnyway={() =>
            update.mutate(
              { input: flagged, sendToReview: true },
              {
                onSuccess: () => {
                  setFlagged(null);
                  setSaved(true);
                },
              },
            )
          }
        />
      )}
    </section>
  );
}
