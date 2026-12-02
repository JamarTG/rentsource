import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { REPORT_REASON_LABELS, REPORT_REASONS } from '@rentsource/shared';
import { FlagIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { ReportDialog } from './ReportDialog';

const linkClass =
  'inline-flex items-center gap-1.5 text-sm text-subtle underline-offset-2 hover:text-ink hover:underline';

export function ReportListing({ slug }: { slug: string }) {
  const { data: user } = useCurrentUser();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);

  if (!user) {
    return (
      <Link to={`/login?next=${encodeURIComponent(location.pathname)}`} className={linkClass}>
        <FlagIcon className="size-4" />
        Report this listing
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={linkClass}>
        <FlagIcon className="size-4" />
        {sent ? 'Reported. Thank you' : 'Report this listing'}
      </button>
      <ReportDialog
        open={open}
        onClose={() => setOpen(false)}
        onSent={() => setSent(true)}
        title="Report this listing"
        intro="What's wrong with it? The owner won't see who reported it."
        reasons={REPORT_REASONS}
        labels={REPORT_REASON_LABELS}
        endpoint={`/listings/${encodeURIComponent(slug)}/reports`}
        thanks="Thanks for letting us know. Our team will review it, and your report stays private."
        alreadyReported="You've already reported this listing. Our team will look at it."
      />
    </>
  );
}
