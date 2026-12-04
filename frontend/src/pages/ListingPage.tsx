import { Link, useParams } from 'react-router';
import {
  deliveryLabel,
  PICKUP_LABEL,
  LISTING_STATUS_LABELS,
  PRICE_PERIOD_LABELS,
  formatDate,
  formatJMD,
  formatLongDay,
  listingPageTitle,
  searchPath,
  timeAgo,
  type ListingDetail,
} from '@rentsource/shared';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { CheckCircleIcon } from '@/components/ui/icons';
import { PageSpinner } from '@/components/ui/Spinner';
import { OwnerResponse } from '@/features/listings/OwnerResponse';
import { useCurrentUser, useIsAdmin } from '@/features/auth/hooks';
import { AdminListingPanel } from '@/features/admin/AdminListingPanel';
import { EnquiryForm } from '@/features/enquiries/EnquiryForm';
import { MessageOwner } from '@/features/messages/MessageOwner';
import { ReportListing } from '@/features/reports/ReportListing';
import { useListing, useSimilarToGone } from '@/features/listings/hooks';
import { ListingGrid } from '@/features/listings/ListingCard';
import { PhotoGallery } from '@/features/listings/PhotoGallery';
import { ApiError } from '@/lib/api';
import { PhotoLabels } from '@/features/listings/PhotoLabels';
import { FavouriteButton } from '@/features/favourites/FavouriteButton';

export function ListingPage() {
  const { slug = '' } = useParams();
  const { data, isPending, error } = useListing(slug);
  const isAdmin = useIsAdmin();
  useDocumentTitle(data ? listingPageTitle(data.listing) : null);
  // Was live once: show similar items instead of a dead end.
  const gone = error instanceof ApiError && error.status === 410;
  const { data: alternatives } = useSimilarToGone(slug, gone);

  if (isPending) return <PageSpinner />;
  if (error) {
    const missing = error instanceof ApiError && (error.status === 404 || error.status === 410);
    return (
      <Container size="wide" className="py-16 text-center">
        <h1 className="text-2xl font-bold">
          {missing ? 'This listing is no longer available' : 'Something went wrong'}
        </h1>
        <p className="mt-2 text-subtle">
          {missing ? 'It may have been rented out, paused or removed by the owner.' : error.message}
        </p>
        <ButtonLink to="/" className="mt-6">
          Browse other items
        </ButtonLink>
        {alternatives && alternatives.length > 0 && (
          <section className="mt-12 text-left">
            <h2 className="mb-4 text-lg font-bold">Similar items for rent</h2>
            <ListingGrid listings={alternatives} />
          </section>
        )}
      </Container>
    );
  }

  const { listing, similar } = data;
  return (
    <Container size="wide" className="py-5 sm:py-8">
      {listing.isPreview && (
        <Alert tone="warning" className="mb-4">
          Preview only. This listing is{' '}
          <strong>{LISTING_STATUS_LABELS[listing.status ?? 'draft'].toLowerCase()}</strong> and
          isn't visible to the public.
        </Alert>
      )}

      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-subtle">
        <Link to="/" className="hover:underline">
          All items
        </Link>
        {listing.category.parent && (
          <>
            {' '}
            <span aria-hidden="true">/</span>{' '}
            <Link to={searchPath(listing.category.parent.slug)} className="hover:underline">
              {listing.category.parent.name}
            </Link>
          </>
        )}{' '}
        <span aria-hidden="true">/</span>{' '}
        <Link to={searchPath(listing.category.slug)} className="hover:underline">
          {listing.category.name}
        </Link>{' '}
        <span aria-hidden="true">/</span>{' '}
        <Link
          to={searchPath(listing.category.slug, listing.parish.slug)}
          className="hover:underline"
        >
          {listing.parish.name}
        </Link>
      </nav>

      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <PhotoGallery
            photos={listing.photos}
            title={listing.title}
            overlay={
              <>
                <PhotoLabels
                  status={listing.availabilityStatus}
                  availableFrom={listing.availableFrom}
                  className="left-3 top-3"
                />
                {!listing.viewerIsOwner && !listing.isPreview && (
                  <FavouriteButton
                    listingId={listing.id}
                    title={listing.title}
                    className="right-3 top-3"
                  />
                )}
              </>
            }
          />
        </div>

        <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div className="rounded-2xl bg-surface p-5">
            <h1 className="text-xl font-bold leading-snug">{listing.title}</h1>
            <p className="mt-3 text-2xl font-bold">
              {formatJMD(listing.priceCents)}{' '}
              <span className="text-base font-medium text-subtle">
                {PRICE_PERIOD_LABELS[listing.pricePeriod]}
              </span>
            </p>
            <p className="mt-3 text-sm">{listing.parish.name}</p>
            {listing.publishedAt && (
              <p className="mt-1 text-sm text-subtle">Posted {timeAgo(listing.publishedAt)}</p>
            )}
            {listing.ownerInactiveSince && (
              <p className="mt-2 rounded-lg bg-accent-100 px-3 py-2 text-sm text-accent-600 dark:bg-accent-600/15">
                <strong>May no longer be available.</strong> The owner was last active{' '}
                {timeAgo(listing.ownerInactiveSince)}. You can still message them.
              </p>
            )}
            {listing.availableFrom && (
              <p className="mt-2 text-sm font-semibold text-brand-strong">
                Available from {formatLongDay(listing.availableFrom)}. Save it with the heart to
                find it later.
              </p>
            )}
            {listing.deliveryAvailable && (
              <p className="mt-1 text-sm">{deliveryLabel(listing.deliveryFeeCents)}</p>
            )}
            {isAdmin ? (
              <div className="mt-5 border-t border-line pt-5">
                <AdminListingPanel listingId={listing.id} />
              </div>
            ) : (
              <>
                {!listing.viewerIsOwner && !listing.isPreview && (
                  <MessageOwner slug={listing.slug} ownerName={listing.owner.displayName} />
                )}
              </>
            )}
          </div>
          {!isAdmin && <RequestToRent listing={listing} />}
          <div className="mt-4 rounded-2xl bg-surface p-5 text-sm">
            {listing.owner.verifiedBusiness ? (
              <>
                <p className="truncate font-semibold" title={listing.owner.verifiedBusiness}>
                  {listing.owner.verifiedBusiness}
                </p>
                <p className="mt-0.5 flex items-center gap-1 font-semibold text-brand-strong">
                  <CheckCircleIcon className="size-4 shrink-0" />
                  Verified business
                </p>
                <p className="mt-1 text-subtle">
                  {listing.owner.displayName} · member since {formatDate(listing.owner.memberSince)}
                </p>
              </>
            ) : (
              <>
                <p className="truncate font-semibold">{listing.owner.displayName}</p>
                <p className="text-subtle">Member since {formatDate(listing.owner.memberSince)}</p>
              </>
            )}
            <OwnerResponse response={listing.owner.response} />
          </div>
          {!isAdmin && !listing.viewerIsOwner && !listing.isPreview && (
            <div className="mt-3 px-1">
              <ReportListing slug={listing.slug} />
            </div>
          )}
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <ListingInfo listing={listing} />
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-bold">Similar items</h2>
          <ListingGrid listings={similar} />
        </section>
      )}
    </Container>
  );
}

/** States only what the owner told us, and when. Never promises availability. */
function ListingInfo({ listing }: { listing: ListingDetail }) {
  const handover = [
    listing.pickupAvailable && PICKUP_LABEL,
    listing.deliveryAvailable && deliveryLabel(listing.deliveryFeeCents),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-lg font-bold">About this item</h2>
        <p className="mt-2 whitespace-pre-line text-ink">{listing.description}</p>
      </section>

      <section className="grid gap-4 rounded-2xl bg-surface p-5 sm:grid-cols-2">
        <Detail label="Handover" value={handover} note={listing.deliveryNotes} />
        <Detail label="Location" value={listing.parish.name} />
        <Detail label="Category" value={listing.category.name} />
      </section>

      {listing.conditions && (
        <section>
          <h2 className="text-lg font-bold">Rental conditions</h2>
          <p className="mt-2 whitespace-pre-line text-ink">{listing.conditions}</p>
        </section>
      )}
    </div>
  );
}

function Detail({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <div>
      <p className="text-sm text-subtle">{label}</p>
      <p className="font-medium">{value}</p>
      {note && <p className="mt-0.5 text-sm text-subtle">{note}</p>}
    </div>
  );
}

/**
 * "Request to rent" card. Signed-in visitors who don't own the listing get the form;
 * owners get a pointer to their requests; signed-out visitors are prompted in the
 * contact section above, so nothing extra is shown here.
 */
function RequestToRent({ listing }: { listing: ListingDetail }) {
  const { data: user } = useCurrentUser();
  if (!user || listing.isPreview) return null;
  if (!user.emailVerified && !listing.viewerIsOwner) return null;

  return (
    <section aria-labelledby="request-heading" className="mt-4 rounded-2xl bg-surface p-5">
      <h2 id="request-heading" className="text-base font-bold">
        {listing.viewerIsOwner ? 'This is your listing' : 'Request to rent'}
      </h2>
      {listing.viewerIsOwner ? (
        <p className="mt-2 text-sm text-subtle">
          Messages and requests from renters appear in{' '}
          <Link to="/messages" className="font-semibold text-ink underline">
            your messages
          </Link>
          .
        </p>
      ) : (
        <>
          <div className="mt-3" />
          <EnquiryForm slug={listing.slug} title={listing.title} />
        </>
      )}
    </section>
  );
}
