import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api';

/** What the listing form calls each field, for the list of things to fix. */
const FIELD_LABELS: Record<string, string> = {
  title: 'Title',
  description: 'Description',
  conditions: 'Rental conditions',
  deliveryNotes: 'Delivery notes',
  area: 'Area',
  priceCents: 'Price',
};

/** The problems from an `auto_flagged` error, or null for any other error. */
export function flaggedProblems(error: unknown): Record<string, string[]> | null {
  return error instanceof ApiError && error.code === 'auto_flagged' ? error.fieldErrors : null;
}

/**
 * Shown when the automatic check finds something in a listing: what looks off, and the choice
 * to fix it or send it for a person to check.
 */
export function FlaggedNotice({
  problems,
  onSendAnyway,
  sending,
  className = '',
}: {
  problems: Record<string, string[]>;
  onSendAnyway: () => void;
  sending: boolean;
  className?: string;
}) {
  // Bring it into view (the owner may be at the bottom of a long form) whenever it appears.
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(problems);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [key]);

  return (
    <div
      ref={ref}
      role="status"
      className={`scroll-mt-28 rounded-2xl border border-accent-400 bg-accent-100/50 p-4 text-sm motion-safe:animate-pop sm:p-5 ${className}`}
    >
      <ul className="divide-y divide-accent-400/30">
        {Object.entries(problems).flatMap(([field, messages]) =>
          messages.map((message) => (
            <li key={field + message} className="py-2.5 first:pt-0">
              <p className="text-[0.8125rem] text-subtle">{FIELD_LABELS[field] ?? field}</p>
              <p className="mt-0.5">{message}</p>
            </li>
          )),
        )}
      </ul>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-subtle">Or send it to us to check. It stays hidden until approved.</p>
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0 self-start sm:self-auto"
          onClick={onSendAnyway}
          loading={sending}
        >
          Send for a check
        </Button>
      </div>
    </div>
  );
}
