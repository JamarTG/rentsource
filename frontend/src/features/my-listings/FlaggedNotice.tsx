import { Alert } from '@/components/ui/Alert';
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
  return (
    <Alert tone="warning" title="Some things look off" className={className}>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {Object.entries(problems).flatMap(([field, messages]) =>
          messages.map((message) => (
            <li key={field + message}>
              <strong className="font-semibold">{FIELD_LABELS[field] ?? field}:</strong> {message}
            </li>
          )),
        )}
      </ul>
      <p className="mt-3">
        Fix these and it goes live straight away. Think it's fine as it is? Send it for a person to
        check. It stays hidden until they approve it.
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={onSendAnyway}
        loading={sending}
      >
        Send for a person to check
      </Button>
    </Alert>
  );
}
