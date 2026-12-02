import { useState, type ReactNode } from 'react';
import type { ListingPhoto } from '@rentsource/shared';
import { buttonClasses } from '@/components/ui/Button';
import { Tag } from '@/components/ui/Tag';

export function PhotoGallery({
  photos,
  title,
  overlay,
}: {
  photos: ListingPhoto[];
  title: string;
  overlay?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const current = photos[index] ?? photos[0];

  if (!current) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-white text-muted">
        No photos
      </div>
    );
  }

  const last = photos.length - 1;
  const go = (delta: number) => setIndex((i) => Math.min(last, Math.max(0, i + delta)));

  return (
    <div>
      <div
        className="relative overflow-hidden rounded-lg bg-ink/5 focus-visible:outline-2 focus-visible:outline-ink"
        tabIndex={photos.length > 1 ? 0 : undefined}
        aria-label={
          photos.length > 1 ? `Photos of ${title}. Use the arrow keys to browse.` : undefined
        }
        onKeyDown={(e) => {
          if (photos.length < 2) return;
          if (e.key === 'ArrowLeft') go(-1);
          if (e.key === 'ArrowRight') go(1);
        }}
      >
        <img
          key={current.id}
          src={current.url}
          alt={`${title}, photo ${index + 1} of ${photos.length}`}
          width={current.width}
          height={current.height}
          className="mx-auto aspect-[4/3] max-h-[min(34rem,65vh)] w-full object-contain motion-safe:animate-fade-in"
        />
        {overlay}
        <GalleryArrow direction="previous" onClick={() => go(-1)} disabled={index === 0} />
        <GalleryArrow direction="next" onClick={() => go(1)} disabled={index >= last} />
        {photos.length > 1 && (
          <Tag tone="inverse" className="absolute bottom-3 right-3">
            {index + 1} / {photos.length}
          </Tag>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, i) => (
            <li key={photo.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                className={`block overflow-hidden rounded-lg border-2 transition-[border-color,opacity] ${i === index ? 'border-ink' : 'border-transparent opacity-80 hover:opacity-100'}`}
              >
                <img
                  src={photo.thumbUrl}
                  alt=""
                  className="h-16 w-20 object-cover"
                  loading="lazy"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GalleryArrow({
  direction,
  onClick,
  disabled,
}: {
  direction: 'previous' | 'next';
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <span
      className={`absolute top-1/2 -translate-y-1/2 ${direction === 'next' ? 'right-3' : 'left-3'}`}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={`${direction === 'next' ? 'Next' : 'Previous'} photo`}
        className={buttonClasses('secondary', 'iconLg')}
      >
        <svg
          className="size-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d={direction === 'next' ? 'm9 6 6 6-6 6' : 'm15 6-6 6 6 6'} />
        </svg>
      </button>
    </span>
  );
}
