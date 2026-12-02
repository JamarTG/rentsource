import {
  AVAILABILITY_STATUSES,
  type AvailabilityStatus,
  type OwnerListing,
} from '@rentsource/shared';
import { SelectMenu } from '@/components/ui/SelectMenu';
import { useSetAvailability } from './hooks';

const SHORT: Record<AvailabilityStatus, string> = {
  available: 'Available',
  check_with_owner: 'Ask for dates',
  unavailable: 'Unavailable',
};

/**
 * What renters see about availability, changed in place. A small text menu like
 * "sort: newest first ▾", so it reads as part of the card rather than a separate control.
 */
export function AvailabilitySwitch({ listing }: { listing: OwnerListing }) {
  const set = useSetAvailability(listing.id);
  if (listing.status === 'suspended') return null;
  return (
    <div className="mt-1 text-[0.8125rem]">
      <SelectMenu
        label={`Availability of ${listing.title}`}
        value={listing.availabilityStatus}
        onChange={(value) => {
          if (value !== listing.availabilityStatus) set.mutate(value as AvailabilityStatus);
        }}
        options={AVAILABILITY_STATUSES.map((status) => ({ value: status, label: SHORT[status] }))}
        trigger={(current) => (
          <span className="lowercase text-subtle">
            renters see:{' '}
            <span className="font-semibold text-ink">{current?.label ?? 'available'}</span>
          </span>
        )}
      />
      {set.error && <p className="mt-1 text-xs text-danger">{set.error.message}</p>}
    </div>
  );
}
