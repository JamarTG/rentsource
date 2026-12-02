import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { REPORT_REASON_LABELS, REPORT_REASONS, type ReportReason } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextAreaField } from '@/components/ui/fields';
import { FlagIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { api } from '@/lib/api';

const linkClass =
  'inline-flex items-center gap-1.5 text-sm text-subtle underline-offset-2 hover:text-ink hover:underline';

export function ReportListing({ slug }: { slug: string }) {
  const { data: user } = useCurrentUser();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const send = useMutation({
    mutationFn: () =>
      api.post<{ alreadyReported: boolean }>(`/listings/${encodeURIComponent(slug)}/reports`, {
        reason,
        details,
      }),
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!user) {
    return (
      <Link to={`/login?next=${encodeURIComponent(location.pathname)}`} className={linkClass}>
        <FlagIcon className="size-4" />
        Report this listing
      </Link>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (reason) send.mutate();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={linkClass}>
        <FlagIcon className="size-4" />
        {send.isSuccess ? 'Reported. Thank you' : 'Report this listing'}
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/40 motion-safe:animate-fade-in"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />
          <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl motion-safe:animate-dialog-in">
            <h2 id="report-title" className="text-lg font-bold">
              Report this listing
            </h2>
            {send.isSuccess ? (
              <>
                <p className="mt-2 text-sm text-subtle">
                  {send.data.alreadyReported
                    ? "You've already reported this listing. Our team will look at it."
                    : 'Thanks for letting us know. Our team will review it, and your report stays private.'}
                </p>
                <div className="mt-6 flex justify-end">
                  <Button onClick={() => setOpen(false)}>Done</Button>
                </div>
              </>
            ) : (
              <form onSubmit={submit}>
                <p className="mt-1 text-sm text-subtle">
                  What's wrong with it? The owner won't see who reported it.
                </p>
                <fieldset className="mt-4 space-y-1">
                  <legend className="sr-only">Reason</legend>
                  {REPORT_REASONS.map((r) => (
                    <label
                      key={r}
                      className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface"
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        checked={reason === r}
                        onChange={() => setReason(r)}
                        className="size-[1.125rem] accent-ink"
                      />
                      <span className="text-sm">{REPORT_REASON_LABELS[r]}</span>
                    </label>
                  ))}
                </fieldset>
                <TextAreaField
                  className="mt-3"
                  label="Anything else we should know? (optional)"
                  rows={3}
                  maxLength={500}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />
                {send.error && (
                  <Alert tone="error" className="mt-3">
                    {send.error.message}
                  </Alert>
                )}
                <div className="mt-6 flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="danger"
                    disabled={!reason}
                    loading={send.isPending}
                  >
                    Send report
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
