import {
  AVAILABILITY_LABELS,
  AVAILABILITY_STATUSES,
  type AvailabilityStatus,
  type OwnerListing,
} from '@rentsource/shared';
import { useSetAvailability } from './hooks';

const SHORT: Record<AvailabilityStatus, string> = {
  available: 'Available',
  check_with_owner: 'Ask for dates',
  unavailable: 'Unavailable',
};

export function AvailabilitySwitch({ listing }: { listing: OwnerListing }) {
  const set = useSetAvailability(listing.id);
  if (listing.status === 'suspended') return null;
  return (
    <div className="mt-3">
      <div
        role="radiogroup"
        aria-label={`Availability of ${listing.title}`}
        className="flex rounded-full border border-ink/25 bg-white p-0.5 text-xs font-semibold lowercase"
      >
        {AVAILABILITY_STATUSES.map((status) => {
          const active = listing.availabilityStatus === status;
          return (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={active}
              title={AVAILABILITY_LABELS[status]}
              disabled={set.isPending}
              onClick={() => !active && set.mutate(status)}
              className={`h-7 flex-1 whitespace-nowrap rounded-full px-2 lowercase transition-colors ${
                active ? 'bg-ink text-white' : 'text-subtle hover:text-ink'
              }`}
            >
              {SHORT[status]}
            </button>
          );
        })}
      </div>
      {set.error && <p className="mt-1 text-xs text-danger">{set.error.message}</p>}
    </div>
  );
}
