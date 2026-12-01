import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatRelativeDays,
  REPORT_REASON_LABELS,
  type ListingReportGroup,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PillRow, PillToggle } from '@/components/ui/PillToggle';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { BanButton } from '@/features/admin/BanButton';
import { StatusBadge } from '@/features/my-listings/StatusBadge';
import { api } from '@/lib/api';

function useReports(status: 'open' | 'resolved') {
  return useQuery({
    queryKey: ['admin', 'reports', status],
    queryFn: async () =>
      (await api.get<{ items: ListingReportGroup[] }>(`/admin/reports?status=${status}`)).items,
  });
}

function useReportAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
      reason,
    }: {
      id: number;
      action: 'dismiss' | 'remove';
      reason?: string;
    }) => api.post(`/admin/listings/${id}/reports/${action}`, reason ? { reason } : {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });
}

export function AdminReportsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') === 'resolved' ? 'resolved' : 'open';
  const { data, isPending, isError } = useReports(status);

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Reports"
        description="Listings people have flagged. Keep them up, or take them down and tell the owner why."
      />
      <PillRow label="Report status">
        <PillToggle active={status === 'open'} onClick={() => setParams({})}>
          Needs review
        </PillToggle>
        <PillToggle
          active={status === 'resolved'}
          onClick={() => setParams({ status: 'resolved' })}
        >
          Reviewed
        </PillToggle>
      </PillRow>
      <div className="mt-6">
        {isPending && <PageSpinner />}
        {isError && <Alert tone="error">Reports couldn't be loaded.</Alert>}
        {data?.length === 0 && (
          <p className="py-10 text-center text-subtle">
            {status === 'open' ? 'Nothing to review. 🎉' : 'No reviewed reports yet.'}
          </p>
        )}
        <ul className="space-y-4">
          {data?.map((group) => (
            <ReportCard key={group.listing.id} group={group} open={status === 'open'} />
          ))}
        </ul>
      </div>
    </Container>
  );
}

function ReportCard({ group, open }: { group: ListingReportGroup; open: boolean }) {
  const action = useReportAction();
  const [takingDown, setTakingDown] = useState(false);
  const { listing, owner } = group;

  return (
    <li className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <Link to={`/listings/${listing.slug}`} className="shrink-0">
          {listing.thumbUrl ? (
            <img src={listing.thumbUrl} alt="" className="size-20 rounded-xl object-cover" />
          ) : (
            <span className="block size-20 rounded-xl bg-white" />
          )}
        </Link>
        <div className="min-w-0 flex-1 basis-60 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={listing.status} />
            {listing.hiddenByReports && <Tag tone="attention">Hidden automatically</Tag>}
            {open && (
              <span className="text-sm font-semibold text-danger">
                {group.openCount} {group.openCount === 1 ? 'report' : 'reports'}
              </span>
            )}
            {!open && group.resolution && (
              <Tag tone={group.resolution === 'removed' ? 'critical' : 'neutral'}>
                {group.resolution === 'removed' ? 'Taken down' : 'Kept up'}
              </Tag>
            )}
          </div>
          <Link to={`/listings/${listing.slug}`} className="block font-semibold hover:underline">
            {listing.title}
          </Link>
          <p className="text-sm text-subtle">
            Owner:{' '}
            <Link
              to={`/admin/users/${owner.id}`}
              className="font-semibold text-ink hover:underline"
            >
              {owner.fullName}
            </Link>{' '}
            ({owner.email})
            {owner.status === 'suspended' && <span className="text-danger"> · banned</span>}
          </p>
        </div>
        {open && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={action.isPending && action.variables?.action === 'dismiss'}
              disabled={action.isPending}
              onClick={() => action.mutate({ id: listing.id, action: 'dismiss' })}
            >
              Keep listing
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={action.isPending}
              onClick={() => setTakingDown(true)}
            >
              Take down
            </Button>
            <BanButton
              user={{
                id: owner.id,
                fullName: owner.fullName,
                status: owner.status,
                role: owner.role,
              }}
            />
          </div>
        )}
      </div>

      <ul className="mt-4 divide-y divide-line rounded-xl bg-white">
        {group.reports.map((r) => (
          <li key={r.id} className="px-3 py-2.5 text-sm">
            <p>
              <strong>{REPORT_REASON_LABELS[r.reason]}</strong>{' '}
              <span className="text-subtle">
                by{' '}
                <Link to={`/admin/users/${r.reporter.id}`} className="hover:underline">
                  {r.reporter.fullName}
                </Link>{' '}
                · {formatRelativeDays(r.createdAt)}
              </span>
            </p>
            {r.details && <p className="mt-0.5 text-subtle">{r.details}</p>}
          </li>
        ))}
      </ul>

      {action.error && !takingDown && (
        <Alert tone="error" className="mt-3">
          {action.error.message}
        </Alert>
      )}
      <ConfirmDialog
        open={takingDown}
        title={`Take down "${listing.title}"?`}
        confirmLabel="Take down"
        tone="danger"
        reasonLabel="Reason (emailed to the owner)"
        loading={action.isPending}
        error={action.error?.message}
        onClose={() => {
          setTakingDown(false);
          action.reset();
        }}
        onConfirm={(reason) =>
          action.mutate(
            { id: listing.id, action: 'remove', reason },
            { onSuccess: () => setTakingDown(false) },
          )
        }
      >
        It will be hidden from renters straight away and the owner will be told why.
      </ConfirmDialog>
    </li>
  );
}
