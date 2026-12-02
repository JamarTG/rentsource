import { useState } from 'react';
import {
  formatRelativeDays,
  RATING_REPORT_REASON_LABELS,
  RATING_REPORT_REASONS,
  type ListingRatings as Ratings,
  type PublicRating,
} from '@rentsource/shared';
import { useCurrentUser } from '@/features/auth/hooks';
import { ReportDialog } from '@/features/reports/ReportDialog';
import { Stars } from './Stars';

const FIRST_SHOWN = 5;

/** "★ 4.6 · 12 ratings" next to the price, linking down to the reviews. */
export function RatingSummary({ ratings }: { ratings: Ratings }) {
  if (!ratings.count || ratings.average === null) return null;
  return (
    <a href="#ratings" className="mt-1 inline-flex items-center gap-1.5 text-sm hover:underline">
      <Stars value={ratings.average} className="size-4" />
      <span className="font-semibold">{ratings.average.toFixed(1)}</span>
      <span className="text-subtle">
        · {ratings.count} {ratings.count === 1 ? 'rating' : 'ratings'}
      </span>
    </a>
  );
}

/** The Ratings section under a listing's description. */
export function ListingRatings({ ratings }: { ratings: Ratings }) {
  const [showAll, setShowAll] = useState(false);
  // Nothing until the first rating: a page of "No ratings yet" makes a new site look empty.
  if (!ratings.count || ratings.average === null) return null;
  const shown = showAll ? ratings.items : ratings.items.slice(0, FIRST_SHOWN);

  return (
    <section id="ratings" className="scroll-mt-24">
      <h2 className="text-lg font-bold">Ratings</h2>
      {
        <>
          <div className="mt-2 flex items-center gap-3">
            <span className="text-3xl font-bold">{ratings.average.toFixed(1)}</span>
            <div>
              <Stars value={ratings.average} className="size-5" />
              <p className="text-sm text-subtle">
                {ratings.count} {ratings.count === 1 ? 'rating' : 'ratings'} from renters
              </p>
            </div>
          </div>
          <ul className="mt-4 divide-y divide-line">
            {shown.map((r) => (
              <RatingItem key={r.id} rating={r} />
            ))}
          </ul>
          {ratings.items.length > FIRST_SHOWN && !showAll && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-2 text-sm font-semibold underline"
            >
              Show all {ratings.items.length}
            </button>
          )}
        </>
      }
    </section>
  );
}

function RatingItem({ rating }: { rating: PublicRating }) {
  const { data: user } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Stars value={rating.stars} className="size-3.5" />
        <span className="text-sm font-semibold">{rating.renterName}</span>
        <span className="text-xs text-subtle">· {formatRelativeDays(rating.createdAt)}</span>
        {user && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={sent}
            className="ml-auto text-xs text-subtle underline-offset-2 hover:text-ink hover:underline"
          >
            {sent ? 'Reported' : 'Report'}
          </button>
        )}
      </div>
      {rating.comment && <p className="mt-1 whitespace-pre-line text-sm">{rating.comment}</p>}
      {user && (
        <ReportDialog
          open={open}
          onClose={() => setOpen(false)}
          onSent={() => setSent(true)}
          title="Report this rating"
          intro="What's wrong with it? Our team will check it. Nobody sees who reported it."
          reasons={RATING_REPORT_REASONS}
          labels={RATING_REPORT_REASON_LABELS}
          endpoint={`/ratings/${rating.id}/reports`}
          thanks="Thanks. Our team will review this rating."
          alreadyReported="This rating has already been reported. Our team will look at it."
        />
      )}
    </li>
  );
}
