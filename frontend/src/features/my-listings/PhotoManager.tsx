import { useRef, useState, type ChangeEvent } from 'react';
import {
  ACCEPTED_PHOTO_TYPES,
  MAX_LISTING_PHOTOS,
  MAX_PHOTO_BYTES,
  type OwnerListing,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { useDeletePhoto, useReorderPhotos, useUploadPhoto } from './hooks';
import { Tag } from '@/components/ui/Tag';

const MAX_MB = MAX_PHOTO_BYTES / 1024 / 1024;

export function PhotoManager({ listing }: { listing: OwnerListing }) {
  const upload = useUploadPhoto(listing.id);
  const remove = useDeletePhoto(listing.id);
  const reorder = useReorderPhotos(listing.id);
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const remaining = MAX_LISTING_PHOTOS - listing.photos.length;

  /** Uploads one at a time so each photo gets its own success or error message. */
  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    const problems: string[] = [];
    const accepted = files.filter((file) => {
      if (!(ACCEPTED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
        problems.push(`${file.name}: use a JPEG, PNG or WebP photo.`);
        return false;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        problems.push(`${file.name}: larger than ${MAX_MB} MB.`);
        return false;
      }
      return true;
    });
    if (accepted.length > remaining) {
      problems.push(`Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added.`);
      accepted.length = Math.max(remaining, 0);
    }

    setProgress({ done: 0, total: accepted.length });
    for (const [index, file] of accepted.entries()) {
      try {
        await upload.mutateAsync(file);
      } catch (error) {
        problems.push(`${file.name}: ${error instanceof Error ? error.message : 'upload failed'}`);
      }
      setProgress({ done: index + 1, total: accepted.length });
    }
    setProgress(null);
    setErrors(problems);
  };

  const makeCover = (photoId: number) => {
    const ids = listing.photos.map((p) => p.id);
    reorder.mutate([photoId, ...ids.filter((id) => id !== photoId)]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Photos</h2>
          <p className="text-sm text-subtle">
            {listing.photos.length} of {MAX_LISTING_PHOTOS}. The first photo is the cover. Location
            data is removed automatically.
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept={ACCEPTED_PHOTO_TYPES.join(',')}
          multiple
          className="sr-only"
          onChange={handleFiles}
        />
        <Button
          variant="secondary"
          onClick={() => input.current?.click()}
          disabled={remaining <= 0}
          loading={progress !== null}
        >
          {progress ? `Uploading ${progress.done + 1} of ${progress.total}…` : 'Add photos'}
        </Button>
      </div>

      {errors.length > 0 && (
        <Alert tone="error">
          <ul className="list-disc space-y-1 pl-4">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
      {(remove.error || reorder.error) && (
        <Alert tone="error">{(remove.error ?? reorder.error)?.message}</Alert>
      )}

      {listing.photos.length === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/20 bg-white px-6 py-10 text-center hover:border-brand-300"
        >
          <span className="font-semibold">Add photos of your item</span>
          <span className="mt-1 text-sm text-subtle">
            Clear, well-lit photos get more enquiries. JPEG, PNG or WebP, up to {MAX_MB} MB each.
          </span>
        </button>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
          {listing.photos.map((photo, index) => (
            <li key={photo.id} className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="relative">
                <img
                  src={photo.thumbUrl}
                  alt={`Photo ${index + 1}`}
                  className="aspect-[4/3] w-full object-cover motion-safe:animate-fade-in"
                />
                {index === 0 && (
                  <Tag tone="inverse" className="absolute left-2 top-2">
                    Cover
                  </Tag>
                )}
              </div>
              <div className="flex justify-between gap-2 whitespace-nowrap px-3 py-2 text-sm">
                {index > 0 ? (
                  <button
                    type="button"
                    className="font-medium underline-offset-2 hover:underline"
                    onClick={() => makeCover(photo.id)}
                    disabled={reorder.isPending}
                  >
                    Make cover
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  className="font-medium text-danger underline-offset-2 hover:underline"
                  onClick={() => remove.mutate(photo.id)}
                  disabled={remove.isPending}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
