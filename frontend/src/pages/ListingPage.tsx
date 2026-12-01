import { Link, useParams } from 'react-router';
import {
  AVAILABILITY_LABELS,
  deliveryLabel,
  PICKUP_LABEL,
  LISTING_STATUS_LABELS,
  PRICE_PERIOD_LABELS,
  formatDate,
  formatJMD,
  formatRelativeDays,
  type ListingDetail,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageSpinner } from '@/components/ui/Spinner';
import { ContactPanel } from '@/features/listings/ContactPanel';
import { useCurrentUser } from '@/features/auth/hooks';
import { EnquiryForm } from '@/features/enquiries/EnquiryForm';
import { MessageOwner } from '@/features/messages/MessageOwner';
import { ReportListing } from '@/features/reports/ReportListing';
import { useListing } from '@/features/listings/hooks';
import { ListingGrid } from '@/features/listings/ListingCard';
import { PhotoGallery } from '@/features/listings/PhotoGallery';
import { locationLabel } from '@/features/listings/format';
import { ApiError } from '@/lib/api';
import { CalendarIcon, CheckCircleIcon, TruckIcon, XCircleIcon } from '@/components/ui/icons';

export function ListingPage() {
  const { slug = '' } = useParams();
  const { data, isPending, error } = useListing(slug);

  if (isPending) return <PageSpinner />;
  if (error) {
    const missing = error instanceof ApiError && error.status === 404;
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
            <Link to={`/?category=${listing.category.parent.slug}`} className="hover:underline">
              {listing.category.parent.name}
            </Link>
          </>
        )}{' '}
        <span aria-hidden="true">/</span>{' '}
        <Link to={`/?category=${listing.category.slug}`} className="hover:underline">
          {listing.category.name}
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <PhotoGallery photos={listing.photos} title={listing.title} />
          <ListingInfo listing={listing} />
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl bg-surface p-5">
            <h1 className="text-xl font-bold leading-snug">{listing.title}</h1>
            <p className="mt-3 text-2xl font-bold">
              {formatJMD(listing.priceCents)}{' '}
              <span className="text-base font-medium text-subtle">
                {PRICE_PERIOD_LABELS[listing.pricePeriod]}
              </span>
            </p>
            <p className="mt-3 text-sm">{locationLabel(listing.area, listing.parish.name)}</p>
            <Availability listing={listing} />
            {listing.deliveryAvailable && (
              <p className="mt-2 flex items-center gap-2 text-sm font-medium">
                <TruckIcon className="size-4 shrink-0 text-brand-600" />
                {deliveryLabel(listing.deliveryFeeCents)}
              </p>
            )}
            {!listing.viewerIsOwner && !listing.isPreview && (
              <MessageOwner slug={listing.slug} ownerName={listing.owner.displayName} />
            )}
            <div className="mt-5 border-t border-line pt-5">
              <ContactPanel
                slug={listing.slug}
                title={listing.title}
                methods={listing.contactMethods}
              />
            </div>
          </div>
          <RequestToRent listing={listing} />
          <div className="mt-4 rounded-2xl bg-surface p-5 text-sm">
            <p className="font-semibold">{listing.owner.displayName}</p>
            <p className="text-subtle">Member since {formatDate(listing.owner.memberSince)}</p>
          </div>
          {!listing.viewerIsOwner && !listing.isPreview && (
            <div className="mt-3 px-1">
              <ReportListing slug={listing.slug} />
            </div>
          )}
        </aside>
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
function Availability({ listing }: { listing: ListingDetail }) {
  const status = listing.availabilityStatus;
  const icon =
    status === 'available' ? (
      <CheckCircleIcon className="size-4 shrink-0 text-brand-600" />
    ) : status === 'unavailable' ? (
      <XCircleIcon className="size-4 shrink-0 text-danger" />
    ) : (
      <CalendarIcon className="size-4 shrink-0 text-subtle" />
    );
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm">
      {icon}
      <span className="font-medium">{AVAILABILITY_LABELS[status]}</span>
      <span className="text-subtle">· updated {formatRelativeDays(listing.availabilityUpdatedAt)}</span>
    </p>
  );
}

function ListingInfo({ listing }: { listing: ListingDetail }) {
  const handover = [
    listing.pickupAvailable && PICKUP_LABEL,
    listing.deliveryAvailable && deliveryLabel(listing.deliveryFeeCents),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="mt-6 space-y-6">
      <section>
        <h2 className="text-lg font-bold">About this item</h2>
        <p className="mt-2 whitespace-pre-line text-ink">{listing.description}</p>
      </section>

      <section className="grid gap-4 rounded-2xl bg-surface p-5 sm:grid-cols-2">
        <Detail label="Handover" value={handover} note={listing.deliveryNotes} />
        <Detail label="Location" value={locationLabel(listing.area, listing.parish.name)} />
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
