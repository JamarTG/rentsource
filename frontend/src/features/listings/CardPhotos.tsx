import { useEffect, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import type { ListingPhoto } from '@rentsource/shared';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';

/**
 * A listing card's photo. With several photos it shows ‹ › buttons (on hover, or always on
 * touch screens) and dots underneath, eBay-style, without opening the listing. With one
 * photo it's just the image. The image links to the listing.
 */
export function CardPhotos({
  photos,
  href,
  title,
  className = '',
}: {
  photos: ListingPhoto[];
  href: string;
  title: string;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const current = photos[index] ?? photos[0];

  // Fetch the next photo in the background so flipping feels instant.
  useEffect(() => {
    const next = photos[(index + 1) % Math.max(count, 1)];
    if (count > 1 && next) new Image().src = next.thumbUrl;
  }, [index, count, photos]);

  const go = (event: MouseEvent, delta: number) => {
    event.preventDefault();
    event.stopPropagation();
    setIndex((i) => (i + delta + count) % count);
  };

  const arrow =
    'absolute top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition-opacity hover:bg-white focus-visible:opacity-100 opacity-0 group-hover/photos:opacity-100 [@media(hover:none)]:opacity-100';

  return (
    <div className={className}>
      <div className="group/photos relative aspect-[4/3] overflow-hidden rounded-xl bg-surface">
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block size-full">
          {current ? (
            <img
              src={current.thumbUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-sm text-muted">
              No photo
            </span>
          )}
        </Link>
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => go(e, -1)}
              className={`${arrow} left-2`}
              aria-label={`Previous photo of ${title}`}
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              onClick={(e) => go(e, 1)}
              className={`${arrow} right-2`}
              aria-label={`Next photo of ${title}`}
            >
              <ChevronRightIcon />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div
          className="mt-2 flex justify-center gap-1.5"
          aria-label={`Photo ${index + 1} of ${count}`}
        >
          {photos.map((photo, i) => (
            <span
              key={photo.id}
              className={`size-1.5 rounded-full ${i === index ? 'bg-ink' : 'border border-ink/40'}`}
              aria-hidden="true"
            />
          ))}
        </div>
      )}
    </div>
  );
}
