import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RATING_COMMENT_MAX, type SentEnquiry } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { enquiryKeys } from '@/features/enquiries/hooks';
import { listingKeys } from '@/features/listings/hooks';
import { api } from '@/lib/api';
import { Stars, StarInput } from './Stars';

function useRateRequest(enquiryId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { stars: number; comment: string }) =>
      api.put(`/my/enquiries/${enquiryId}/rating`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: enquiryKeys.all });
      void queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}

/**
 * On a renter's sent request: rate the item once it's allowed (owner responded, start date
 * passed). Shows nothing before then: no prompts, no "did the rental happen?" steps.
 */
export function RateItem({ enquiry }: { enquiry: SentEnquiry }) {
  const rate = useRateRequest(enquiry.id);
  const [editing, setEditing] = useState(false);
  const [stars, setStars] = useState(enquiry.rating?.stars ?? 0);
  const [comment, setComment] = useState(enquiry.rating?.comment ?? '');

  if (!enquiry.canRate && !enquiry.rating) return null;

  if (enquiry.rating && !editing) {
    return (
      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3 text-sm">
        <span className="text-subtle">Your rating</span>
        <Stars value={enquiry.rating.stars} />
        {enquiry.rating.comment && (
          <span className="min-w-0 flex-1 truncate text-subtle" title={enquiry.rating.comment}>
            “{enquiry.rating.comment}”
          </span>
        )}
        {enquiry.canRate && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="font-semibold underline"
          >
            Edit
          </button>
        )}
      </div>
    );
  }

  const save = () =>
    rate.mutate({ stars, comment: comment.trim() }, { onSuccess: () => setEditing(false) });

  return (
    <div className="w-full border-t border-line pt-3">
      <p className="text-sm font-semibold">How was {enquiry.listing.title}?</p>
      <div className="mt-1">
        <StarInput value={stars} onChange={setStars} disabled={rate.isPending} />
      </div>
      {stars > 0 && (
        <div className="mt-3 space-y-2 motion-safe:animate-fade-in">
          <label htmlFor={`rating-comment-${enquiry.id}`} className="sr-only">
            Comment
          </label>
          <textarea
            id={`rating-comment-${enquiry.id}`}
            rows={2}
            maxLength={RATING_COMMENT_MAX}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Anything other renters should know? (optional)"
            className="block w-full resize-none rounded-xl border border-ink/25 bg-white px-3 py-2 text-sm focus:border-ink/60 focus:outline-none"
          />
          {rate.error && <Alert tone="error">{rate.error.message}</Alert>}
          <div className="flex gap-2">
            <Button size="sm" loading={rate.isPending} onClick={save}>
              {enquiry.rating ? 'Save rating' : 'Post rating'}
            </Button>
            {editing && (
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
          <p className="text-xs text-subtle">
            Shown on the listing with your first name. The owner can't edit or remove it.
          </p>
        </div>
      )}
    </div>
  );
}
