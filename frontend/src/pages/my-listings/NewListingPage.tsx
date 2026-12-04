import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatRelativeDays, type ListingInput, type OwnerListing } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { BackLink } from '@/components/ui/BackLink';
import { PageSpinner } from '@/components/ui/Spinner';
import { useCurrentUser } from '@/features/auth/hooks';
import { VerifyEmailNote } from '@/features/auth/VerifyEmailNote';
import { listingKeys } from '@/features/listings/hooks';
import { flaggedProblems } from '@/features/my-listings/FlaggedNotice';
import { ListingForm, type ListingFormValues } from '@/features/my-listings/ListingForm';
import { PhotoPicker } from '@/features/my-listings/PhotoPicker';
import { myListingKeys } from '@/features/my-listings/hooks';
import { api } from '@/lib/api';
import { deleteDraft, loadDraft, saveDraft } from '@/lib/draftStore';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';

type Intent = 'submit' | 'draft';

/** What the edit page shows after creation (passed via router state). */
export interface CreatedState {
  created: true;
  submitted: boolean;
  failedPhotos: string[];
  /** What the automatic check found, if it stopped the listing going live. */
  flagged?: Record<string, string[]>;
}

/** An unfinished listing, saved in this browser while the owner fills in the form. */
interface SavedDraft {
  values: Partial<ListingFormValues>;
  photos: File[];
  savedAt: string;
}

const AUTOSAVE_DELAY_MS = 500;

/**
 * Keeps an unfinished form in browser storage, keyed by user so drafts never leak between
 * accounts on a shared device. Saves shortly after each change, and immediately when the
 * page is hidden (tab switch, app switch, closing the tab).
 */
function useListingDraft(userId: number | undefined) {
  const key = userId ? `new-listing:${userId}` : null;
  const [restored, setRestored] = useState<SavedDraft | null>(null);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef<SavedDraft>({ values: {}, photos: [], savedAt: '' });
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void loadDraft<SavedDraft>(key).then((draft) => {
      if (cancelled) return;
      if (draft) {
        latest.current = draft;
        setRestored(draft);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!key || !dirty.current) return;
    dirty.current = false;
    const draft = { ...latest.current, savedAt: new Date().toISOString() };
    // If photos are too big for storage, at least keep the typed details.
    if (!(await saveDraft(key, draft))) await saveDraft(key, { ...draft, photos: [] });
  }, [key]);

  const update = useCallback(
    (changes: Partial<Pick<SavedDraft, 'values' | 'photos'>>) => {
      latest.current = { ...latest.current, ...changes };
      dirty.current = true;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    },
    [flush],
  );

  // Save straight away when the user leaves the page or this component unmounts.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && void flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      void flush();
    };
  }, [flush]);

  const discard = useCallback(async () => {
    clearTimeout(timer.current);
    dirty.current = false;
    latest.current = { values: {}, photos: [], savedAt: '' };
    setRestored(null);
    if (key) await deleteDraft(key);
  }, [key]);

  return { loaded: loaded || !key, restored, update, discard };
}

/**
 * One form for everything: details and photos. On submit it creates the listing, uploads
 * the photos one by one (with progress), and optionally sends it straight to review.
 * Progress is auto-saved, so leaving the page never loses the owner's work.
 */
export function NewListingPage() {
  const { data: user } = useCurrentUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const draft = useListingDraft(user?.id);
  const { update: updateDraft } = draft;
  const saveValues = useCallback(
    (values: Partial<ListingFormValues>) => updateDraft({ values }),
    [updateDraft],
  );
  const [formKey, setFormKey] = useState(0);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState<string | undefined>();
  const [pending, setPending] = useState<Intent | null>(null);
  const [progress, setProgress] = useState<string | undefined>();

  // Put restored photos back into the picker once the draft has loaded.
  useEffect(() => {
    if (draft.restored) setPhotos(draft.restored.photos);
  }, [draft.restored]);

  const changePhotos = (files: File[]) => {
    setPhotos(files);
    draft.update({ photos: files });
    if (files.length) setPhotoError(undefined);
  };

  const startOver = async () => {
    await draft.discard();
    setPhotos([]);
    setPhotoError(undefined);
    setFormKey((k) => k + 1); // remount the form with empty fields
  };

  const handleSubmit = async (input: ListingInput, intent: string) => {
    if (intent === 'submit' && photos.length === 0) {
      setPhotoError('Add at least one photo to post it, or save it as a draft.');
      document.getElementById('photos')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setPhotoError(undefined);
    setPending(intent as Intent);

    try {
      // 1. Create the listing (field errors from the server are shown by the form).
      setProgress('Saving…');
      const { listing } = await api.post<{ listing: OwnerListing }>('/my/listings', input);
      // The listing now exists on the server, so the browser copy is no longer needed.
      await draft.discard();

      // 2. Upload photos in order, so the first one stays the cover.
      const failedPhotos: string[] = [];
      for (const [index, file] of photos.entries()) {
        setProgress(`Uploading photo ${index + 1} of ${photos.length}…`);
        const form = new FormData();
        form.append('photo', file);
        try {
          await api.upload(`/my/listings/${listing.id}/photos`, form);
        } catch (error) {
          failedPhotos.push(
            `${file.name}: ${error instanceof Error ? error.message : 'upload failed'}`,
          );
        }
      }

      // 3. Post it if asked and at least one photo made it.
      // Clean listings go live; if the automatic check finds something, the edit page shows
      // what, with the choice to fix it or send it for a person to check.
      let submitted = false;
      let flagged: Record<string, string[]> | undefined;
      if (intent === 'submit' && failedPhotos.length < photos.length) {
        setProgress('Submitting…');
        try {
          await api.post(`/my/listings/${listing.id}/submit`);
          submitted = true;
        } catch (error) {
          const problems = flaggedProblems(error);
          if (!problems) throw error;
          flagged = problems;
        }
      }

      void queryClient.invalidateQueries({ queryKey: myListingKeys.all });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
      const state: CreatedState = { created: true, submitted, failedPhotos, flagged };
      navigate(`/my/listings/${listing.id}`, { replace: true, state });
    } finally {
      setPending(null);
      setProgress(undefined);
    }
  };

  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader
        before={<BackLink to="/my/listings">My listings</BackLink>}
        title="List an item"
        description="Add photos and details. Your progress is saved automatically, so you can leave and finish later."
      />

      {draft.restored && (
        <Alert tone="info" className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              We restored the listing you started {formatRelativeDays(draft.restored.savedAt)}. Pick
              up where you left off.
            </span>
            <button type="button" onClick={startOver} className="font-semibold underline">
              Start over
            </button>
          </div>
        </Alert>
      )}

      <div className="rounded-2xl bg-surface p-5 sm:p-8">
        {!draft.loaded ? (
          <PageSpinner />
        ) : (
          <ListingForm
            key={formKey}
            initialValues={formKey === 0 ? draft.restored?.values : undefined}
            onValuesChange={saveValues}
            pending={pending}
            pendingLabel={progress}
            actions={[
              { intent: 'submit', label: 'Post listing' },
              { intent: 'draft', label: 'Save as draft', variant: 'secondary' },
            ]}
            header={
              <div id="photos" className="scroll-mt-24">
                <PhotoPicker files={photos} onChange={changePhotos} error={photoError} />
              </div>
            }
            onSubmit={handleSubmit}
            blockedReason={
              user && !user.emailVerified ? (
                <VerifyEmailNote action="submit this listing. What you have typed stays saved on this device meanwhile" />
              ) : undefined
            }
          />
        )}
      </div>
    </Container>
  );
}
