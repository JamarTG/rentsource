import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ACCEPTED_PHOTO_TYPES, MAX_LISTING_PHOTOS, MAX_PHOTO_BYTES } from '@rentsource/shared';
import { Tag } from '@/components/ui/Tag';
import { FieldError } from '@/components/ui/FieldError';

const MAX_MB = MAX_PHOTO_BYTES / 1024 / 1024;

/** Checks files before upload. Returns the accepted files and a message for each rejected one. */
export function validatePhotos(
  files: File[],
  room: number,
): { accepted: File[]; problems: string[] } {
  const problems: string[] = [];
  const accepted: File[] = [];
  for (const file of files) {
    if (!(ACCEPTED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
      problems.push(`${file.name}: use a JPEG, PNG or WebP photo.`);
    } else if (file.size > MAX_PHOTO_BYTES) {
      problems.push(`${file.name}: larger than ${MAX_MB} MB.`);
    } else if (accepted.length >= room) {
      problems.push(`${file.name}: a listing can have up to ${MAX_LISTING_PHOTOS} photos.`);
    } else {
      accepted.push(file);
    }
  }
  return { accepted, problems };
}

/**
 * Chooses photos before a listing exists: previews them locally, lets the owner remove
 * them or pick the cover. Nothing is uploaded until the form is submitted.
 */
export function PhotoPicker({
  files,
  onChange,
  error,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  // Object URLs for previews, released when the files change or the picker unmounts.
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const add = (incoming: File[]) => {
    const { accepted, problems } = validatePhotos(incoming, MAX_LISTING_PHOTOS - files.length);
    setProblems(problems);
    if (accepted.length) onChange([...files, ...accepted]);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    add(Array.from(event.dataTransfer.files));
  };

  const remove = (index: number) => onChange(files.filter((_, i) => i !== index));
  const makeCover = (index: number) =>
    onChange([files[index]!, ...files.filter((_, i) => i !== index)]);
  const full = files.length >= MAX_LISTING_PHOTOS;

  return (
    <fieldset>
      <legend className="text-lg font-semibold">Photos</legend>
      <p className="mt-1 text-sm text-subtle">
        Add up to {MAX_LISTING_PHOTOS}. The first photo is the cover. Clear, well-lit photos get
        more enquiries.
      </p>

      <input
        ref={input}
        type="file"
        accept={ACCEPTED_PHOTO_TYPES.join(',')}
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />

      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
        {files.map((file, index) => (
          <li
            key={`${file.name}-${file.lastModified}-${index}`}
            className="overflow-hidden rounded-xl border border-line bg-white"
          >
            <div className="relative">
              <img
                src={previews[index]}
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
                  onClick={() => makeCover(index)}
                >
                  Make cover
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                className="font-medium text-danger underline-offset-2 hover:underline"
                onClick={() => remove(index)}
              >
                Remove
              </button>
            </div>
          </li>
        ))}

        {!full && (
          <li className={files.length === 0 ? 'col-span-full' : ''}>
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 text-center transition-colors ${
                files.length === 0 ? 'py-12' : 'aspect-[4/3] h-full'
              } ${dragging ? 'border-brand-600 bg-brand-50' : error ? 'border-danger bg-danger-50' : 'border-ink/20 bg-white hover:border-ink/40'}`}
            >
              <svg
                className="size-7 text-subtle"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="15" rx="2" />
                <circle cx="9" cy="11" r="2" />
                <path d="m21 17-5-5-9 8" />
              </svg>
              <span className="font-semibold">
                {files.length === 0 ? 'Add photos' : 'Add more'}
              </span>
              {files.length === 0 && (
                <span className="text-sm text-subtle">
                  Click to choose, or drag photos here. JPEG, PNG or WebP, up to {MAX_MB} MB each.
                </span>
              )}
            </button>
          </li>
        )}
      </ul>

      {error && <FieldError className="mt-2">{error}</FieldError>}
      {problems.length > 0 && (
        <ul className="mt-2 space-y-1">
          {problems.map((p) => (
            <li key={p}>
              <FieldError>{p}</FieldError>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
