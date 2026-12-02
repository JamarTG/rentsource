import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  formatDate,
  formatJMD,
  formatRelativeDays,
  VERIFICATION_STATUSES,
  type AdminVerification,
  type VerificationStatus,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PillRow, PillToggle } from '@/components/ui/PillToggle';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  useAdminVerifications,
  useApproveVerification,
  useDeclineVerification,
} from '@/features/verification/hooks';

const TAB_LABELS: Record<VerificationStatus, string> = {
  pending: 'Waiting',
  approved: 'Verified',
  rejected: 'Rejected',
  revoked: 'Removed',
};

const EMPTY: Record<VerificationStatus, string> = {
  pending: 'No requests waiting. 🎉',
  approved: 'No verified businesses yet.',
  rejected: 'Nothing rejected.',
  revoked: 'No badges removed.',
};

/**
 * Staff check each business by phone (registration number, who they are), take the fee
 * offline, then approve with a note of how they paid.
 */
export function AdminVerificationsPage() {
  const [params, setParams] = useSearchParams();
  const status =
    VERIFICATION_STATUSES.find((s) => s === params.get('status')) ?? ('pending' as const);
  const { data, isPending, isError } = useAdminVerifications(status);

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Business verification"
        description="Call each business to confirm their details and take the fee, then approve."
      />
      <PillRow label="Verification status">
        {VERIFICATION_STATUSES.map((s) => (
          <PillToggle
            key={s}
            active={s === status}
            onClick={() => setParams(s === 'pending' ? {} : { status: s })}
          >
            {TAB_LABELS[s]}
          </PillToggle>
        ))}
      </PillRow>
      <div className="mt-6">
        {isPending && <PageSpinner />}
        {isError && <Alert tone="error">Verification requests couldn't be loaded.</Alert>}
        {data?.length === 0 && <p className="py-10 text-center text-subtle">{EMPTY[status]}</p>}
        <ul className="space-y-4">
          {data?.map((v) => (
            <VerificationCard key={v.id} v={v} />
          ))}
        </ul>
      </div>
    </Container>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function VerificationCard({ v }: { v: AdminVerification }) {
  const approve = useApproveVerification();
  const decline = useDeclineVerification();
  const [dialog, setDialog] = useState<'approve' | 'decline' | null>(null);
  const active =
    v.status === 'approved' && v.verifiedUntil && new Date(v.verifiedUntil) > new Date();
  const close = () => {
    setDialog(null);
    approve.reset();
    decline.reset();
  };

  return (
    <li className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="line-clamp-2 text-lg font-bold" title={v.businessName}>
            {v.businessName}
          </p>
          <p className="text-sm text-subtle">
            Requested {formatRelativeDays(v.createdAt)} by{' '}
            <Link
              to={`/admin/users/${v.user.id}`}
              className="font-semibold text-ink hover:underline"
            >
              {v.user.fullName}
            </Link>{' '}
            ({v.user.email})
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {v.status === 'pending' && (
            <>
              <Button size="sm" onClick={() => setDialog('approve')}>
                Approve
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setDialog('decline')}>
                Reject
              </Button>
            </>
          )}
          {active && (
            <Button size="sm" variant="danger" onClick={() => setDialog('decline')}>
              Remove badge
            </Button>
          )}
        </div>
      </div>

      <dl className="mt-4 grid gap-3 rounded-xl bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Registration number / TRN">{v.registrationNumber}</Detail>
        <Detail label="Phone">
          <a href={`tel:${v.phone.replace(/[^\d+]/g, '')}`} className="font-semibold underline">
            {v.phone}
          </a>
        </Detail>
        <Detail label="Address">{v.address}</Detail>
        {v.website && (
          <Detail label="Website">
            <a href={v.website} target="_blank" rel="noopener noreferrer" className="underline">
              {v.website}
            </a>
          </Detail>
        )}
        <Detail label="Fee">
          {formatJMD(v.feeCents)} for {v.durationDays} days
        </Detail>
        {v.verifiedUntil && v.status === 'approved' && (
          <Detail label="Verified until">{formatDate(v.verifiedUntil)}</Detail>
        )}
        {v.paymentNote && <Detail label="Payment">{v.paymentNote}</Detail>}
        {v.decisionReason && <Detail label="Reason given">{v.decisionReason}</Detail>}
        {v.reviewedBy && v.reviewedAt && (
          <Detail label="Decided by">
            {v.reviewedBy}, {formatRelativeDays(v.reviewedAt)}
          </Detail>
        )}
      </dl>

      <ConfirmDialog
        open={dialog === 'approve'}
        title={`Verify ${v.businessName}?`}
        confirmLabel="Approve"
        reasonLabel="How did they pay? (e.g. bank transfer and reference, cash receipt no.)"
        loading={approve.isPending}
        error={approve.error?.message}
        onClose={close}
        onConfirm={(paymentNote) =>
          approve.mutate({ id: v.id, paymentNote }, { onSuccess: () => setDialog(null) })
        }
      >
        Only approve once you've confirmed their registration and received the{' '}
        {formatJMD(v.feeCents)} fee. The badge shows on their listings for {v.durationDays} days.
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'decline'}
        title={active ? `Remove ${v.businessName}'s badge?` : `Reject ${v.businessName}?`}
        confirmLabel={active ? 'Remove badge' : 'Reject'}
        tone="danger"
        reasonLabel="Reason (emailed to the business)"
        minReasonLength={10}
        loading={decline.isPending}
        error={decline.error?.message}
        onClose={close}
        onConfirm={(reason) =>
          decline.mutate({ id: v.id, reason }, { onSuccess: () => setDialog(null) })
        }
      >
        {active
          ? 'The badge disappears from their listings straight away.'
          : 'They can fix the problem and apply again.'}
      </ConfirmDialog>
    </li>
  );
}
