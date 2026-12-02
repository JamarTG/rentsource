import { REPLY_TIME_LABELS, type OwnerResponse as Response } from '@rentsource/shared';
import { ClockIcon } from '@/components/ui/icons';

/** "Replies to 90% of requests · usually within a few hours". Hidden until there's enough history. */
export function OwnerResponse({ response }: { response: Response | null }) {
  if (!response) return null;
  const text =
    response.rate === 0 || !response.replyTime
      ? 'Hasn’t replied to recent requests'
      : `Replies to ${response.rate}% of requests · usually ${REPLY_TIME_LABELS[response.replyTime]}`;
  return (
    <p className="mt-2 flex items-start gap-1.5 text-subtle">
      <ClockIcon className="mt-0.5 size-4 shrink-0" />
      <span>{text}</span>
    </p>
  );
}
