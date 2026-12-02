import { raisedSurface } from '@/components/ui/Button';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { ListingPhoto } from '@rentsource/shared';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';

export function CardPhotos({
  photos,
  href,
  title,
  dimmed = false,
  overlay,
  className = '',
}: {
  photos: ListingPhoto[];
  href: string;
  title: string;
  dimmed?: boolean;
  overlay?: ReactNode;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const current = photos[index] ?? photos[0];

  useEffect(() => {
    const next = photos[(index + 1) % Math.max(count, 1)];
    if (count > 1 && next) new Image().src = next.thumbUrl;
  }, [index, count, photos]);

  const go = (event: MouseEvent, delta: number) => {
    event.preventDefault();
    event.stopPropagation();
    setIndex((i) => (i + delta + count) % count);
  };

  const arrow = `absolute top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full ${raisedSurface} transition-opacity active:translate-y-[calc(-50%+1px)] focus-visible:opacity-100 opacity-0 group-hover/photos:opacity-100 [@media(hover:none)]:opacity-100`;

  return (
    <div className={className}>
      <div className="group/photos relative aspect-[4/3] overflow-hidden rounded-xl bg-surface">
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block size-full">
          {current ? (
            <img
              key={current.id}
              src={current.thumbUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className={`size-full object-cover transition-transform duration-300 ease-out group-hover/photos:scale-[1.03] motion-safe:animate-fade-in ${dimmed ? 'opacity-55' : ''}`}
            />
          ) : (
            <span className="flex size-full items-center justify-center text-sm text-muted">
              No photo
            </span>
          )}
        </Link>
        {overlay}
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
      {count <= 1 && <div className="mt-2 h-1.5" aria-hidden="true" />}
      {count > 1 && (
        <div
          className="mt-2 flex h-1.5 items-center justify-center"
          role="group"
          aria-label={`Photo ${index + 1} of ${count}`}
        >
          {photos.map((photo, i) => (
            // Each dot jumps to its photo. The button is bigger than the dot so it's easy to tap.
            <button
              key={photo.id}
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setIndex(i);
              }}
              aria-label={`Show photo ${i + 1} of ${title}`}
              aria-current={i === index}
              className="group/dot flex size-3.5 items-center justify-center"
            >
              <span
                className={`size-1.5 rounded-full transition-transform group-hover/dot:scale-125 ${
                  i === index ? 'bg-ink' : 'border border-ink/40'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
