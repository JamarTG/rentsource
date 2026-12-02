import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextAreaField } from '@/components/ui/fields';
import { api } from '@/lib/api';

interface Props<R extends string> {
  open: boolean;
  onClose: () => void;
  onSent?: () => void;
  title: string;
  /** One line under the title, above the reasons. */
  intro: string;
  reasons: readonly R[];
  labels: Record<R, string>;
  /** API path the report is posted to. */
  endpoint: string;
  thanks: string;
  alreadyReported: string;
}

/** The "what's wrong?" dialog shared by listing and chat reports. */
export function ReportDialog<R extends string>({
  open,
  onClose,
  onSent,
  title,
  intro,
  reasons,
  labels,
  endpoint,
  thanks,
  alreadyReported,
}: Props<R>) {
  const [reason, setReason] = useState<R | null>(null);
  const [details, setDetails] = useState('');
  const send = useMutation({
    mutationFn: () => api.post<{ alreadyReported: boolean }>(endpoint, { reason, details }),
    onSuccess: () => onSent?.(),
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (reason) send.mutate();
  };

  return (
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
        onClick={onClose}
      />
      <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl motion-safe:animate-dialog-in">
        <h2 id="report-title" className="text-lg font-bold">
          {title}
        </h2>
        {send.isSuccess ? (
          <>
            <p className="mt-2 text-sm text-subtle">
              {send.data.alreadyReported ? alreadyReported : thanks}
            </p>
            <div className="mt-6 flex justify-end">
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <p className="mt-1 text-sm text-subtle">{intro}</p>
            <fieldset className="mt-4 space-y-1">
              <legend className="sr-only">Reason</legend>
              {reasons.map((r) => (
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
                  <span className="text-sm">{labels[r]}</span>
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
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" disabled={!reason} loading={send.isPending}>
                Send report
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
