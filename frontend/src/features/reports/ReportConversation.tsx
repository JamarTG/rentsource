import { useState } from 'react';
import { CONVERSATION_REPORT_REASON_LABELS, CONVERSATION_REPORT_REASONS } from '@rentsource/shared';
import { FlagIcon } from '@/components/ui/icons';
import { ReportDialog } from './ReportDialog';

/** Flag button for a chat header. */
export function ReportConversation({
  conversationId,
  otherName,
}: {
  conversationId: number;
  otherName: string;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={sent ? 'Reported' : 'Report this conversation'}
        aria-label={sent ? 'Reported' : 'Report this conversation'}
        className="shrink-0 rounded-full p-2 text-subtle hover:bg-surface hover:text-ink"
      >
        <FlagIcon className="size-5" />
      </button>
      <ReportDialog
        open={open}
        onClose={() => setOpen(false)}
        onSent={() => setSent(true)}
        title={`Report ${otherName}`}
        intro="What's happening? Our team will read this conversation. They won't be told who reported them."
        reasons={CONVERSATION_REPORT_REASONS}
        labels={CONVERSATION_REPORT_REASON_LABELS}
        endpoint={`/my/conversations/${conversationId}/reports`}
        thanks="Thanks for telling us. Our team will review the conversation. If you feel unsafe, stop replying and don't meet up or send money."
        alreadyReported="You've already reported this conversation. Our team will look at it."
      />
    </>
  );
}
