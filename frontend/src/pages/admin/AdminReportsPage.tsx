import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CONVERSATION_REPORT_REASON_LABELS,
  formatDate,
  formatDayRange,
  RATING_REPORT_REASON_LABELS,
  type AdminRating,
  formatRelativeDays,
  REPORT_REASON_LABELS,
  type ConversationReport,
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
import { Stars } from '@/features/ratings/Stars';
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
  // Ratings links use "reviewed" for decided reports; treat it the same as "resolved".
  const status = ['resolved', 'reviewed'].includes(params.get('status') ?? '')
    ? 'resolved'
    : 'open';
  const rawKind = params.get('kind');
  const kind =
    rawKind === 'conversations' || rawKind === 'ratings' ? rawKind : ('listings' as const);
  const set = (next: { kind?: string; status?: string }) => {
    const merged = { kind, status, ...next };
    const query: Record<string, string> = {};
    if (merged.kind !== 'listings') query.kind = merged.kind;
    if (merged.status === 'resolved') query.status = 'resolved';
    setParams(query);
  };

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Reports"
        description="Listings, conversations and ratings people have flagged."
      />
      <PillRow label="What was reported">
        <PillToggle active={kind === 'listings'} onClick={() => set({ kind: 'listings' })}>
          Listings
        </PillToggle>
        <PillToggle
          active={kind === 'conversations'}
          onClick={() => set({ kind: 'conversations' })}
        >
          Conversations
        </PillToggle>
        <PillToggle active={kind === 'ratings'} onClick={() => set({ kind: 'ratings' })}>
          Ratings
        </PillToggle>
      </PillRow>
      <div className="mt-2" />
      <PillRow label="Report status">
        <PillToggle active={status === 'open'} onClick={() => set({ status: 'open' })}>
          Needs review
        </PillToggle>
        <PillToggle active={status === 'resolved'} onClick={() => set({ status: 'resolved' })}>
          Reviewed
        </PillToggle>
      </PillRow>
      <div className="mt-6">
        {kind === 'listings' ? (
          <ListingReports status={status} />
        ) : kind === 'conversations' ? (
          <ConversationReports status={status} />
        ) : (
          <RatingReports status={status} />
        )}
      </div>
    </Container>
  );
}

function Empty({ open }: { open: boolean }) {
  return (
    <p className="py-10 text-center text-subtle">
      {open ? 'Nothing to review. 🎉' : 'No reviewed reports yet.'}
    </p>
  );
}

function ListingReports({ status }: { status: 'open' | 'resolved' }) {
  const { data, isPending, isError } = useReports(status);
  return (
    <>
      {isPending && <PageSpinner />}
      {isError && <Alert tone="error">Reports couldn't be loaded.</Alert>}
      {data?.length === 0 && <Empty open={status === 'open'} />}
      <ul className="space-y-4">
        {data?.map((group) => (
          <ReportCard key={group.listing.id} group={group} open={status === 'open'} />
        ))}
      </ul>
    </>
  );
}

function ConversationReports({ status }: { status: 'open' | 'resolved' }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'conversation-reports', status],
    queryFn: async () =>
      (
        await api.get<{ items: ConversationReport[] }>(
          `/admin/conversation-reports?status=${status}`,
        )
      ).items,
  });
  return (
    <>
      {isPending && <PageSpinner />}
      {isError && <Alert tone="error">Reports couldn't be loaded.</Alert>}
      {data?.length === 0 && <Empty open={status === 'open'} />}
      <ul className="space-y-4">
        {data?.map((report) => (
          <ConversationReportCard key={report.id} report={report} />
        ))}
      </ul>
    </>
  );
}

function ConversationReportCard({ report }: { report: ConversationReport }) {
  const queryClient = useQueryClient();
  const resolve = useMutation({
    mutationFn: (resolution: 'dismissed' | 'actioned') =>
      api.post(`/admin/conversation-reports/${report.id}/resolve`, { resolution }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });
  const { reported, reporter } = report;
  const open = report.resolution === null;
  const reporterFirst = reporter.fullName.split(' ')[0];
  const reportedFirst = reported.fullName.split(' ')[0];

  return (
    <li className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1 basis-60 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong>{CONVERSATION_REPORT_REASON_LABELS[report.reason]}</strong>
            {!open && (
              <Tag tone={report.resolution === 'actioned' ? 'critical' : 'neutral'}>
                {report.resolution === 'actioned' ? 'Handled' : 'No action needed'}
              </Tag>
            )}
          </div>
          <p className="text-sm">
            <Link to={`/admin/users/${reported.id}`} className="font-semibold hover:underline">
              {reported.fullName}
            </Link>{' '}
            <span className="text-subtle">({reported.email})</span>
            {reported.status === 'suspended' && <span className="text-danger"> · banned</span>}
            {reported.status === 'deleted' && (
              <span className="text-subtle"> · account deleted</span>
            )}
          </p>
          <p className="text-sm text-subtle">
            Reported by{' '}
            <Link to={`/admin/users/${reporter.id}`} className="hover:underline">
              {reporter.fullName}
            </Link>{' '}
            · {formatRelativeDays(report.createdAt)}
            {report.subject && <> · {report.subject}</>}
          </p>
          {report.details && <p className="pt-1 text-sm">“{report.details}”</p>}
        </div>
        {open && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={resolve.isPending && resolve.variables === 'dismissed'}
              disabled={resolve.isPending}
              onClick={() => resolve.mutate('dismissed')}
            >
              No action needed
            </Button>
            <Button
              size="sm"
              loading={resolve.isPending && resolve.variables === 'actioned'}
              disabled={resolve.isPending}
              onClick={() => resolve.mutate('actioned')}
            >
              Mark handled
            </Button>
            {reported.status !== 'deleted' && <BanButton user={reported} />}
          </div>
        )}
      </div>

      <details className="mt-4 rounded-xl bg-white">
        <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold">
          Conversation at the time of the report ({report.transcript.length}{' '}
          {report.transcript.length === 1 ? 'message' : 'messages'})
        </summary>
        <ol className="max-h-96 space-y-2 overflow-y-auto border-t border-line px-3 py-3 text-sm">
          {report.transcript.map((m, i) => (
            <li key={i} className={m.fromReporter ? 'text-subtle' : ''}>
              <span className="font-semibold">
                {m.fromReporter ? reporterFirst : reportedFirst}
              </span>{' '}
              <span className="text-xs text-subtle">
                {formatDate(m.createdAt)}
                {m.kind === 'request' && ' · rental request'}
              </span>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
            </li>
          ))}
        </ol>
      </details>

      {resolve.error && (
        <Alert tone="error" className="mt-3">
          {resolve.error.message}
        </Alert>
      )}
    </li>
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
          <Link
            to={`/listings/${listing.slug}`}
            title={listing.title}
            className="line-clamp-2 font-semibold hover:underline"
          >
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

/** Reported ratings: staff keep them (report dismissed) or hide them from the listing. */
function RatingReports({ status }: { status: 'open' | 'resolved' }) {
  const queryClient = useQueryClient();
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'rating-reports', status],
    queryFn: async () =>
      (
        await api.get<{ items: AdminRating[] }>(
          `/admin/ratings?status=${status === 'open' ? 'open' : 'reviewed'}`,
        )
      ).items,
  });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'keep' | 'hide' }) =>
      api.post(`/admin/ratings/${id}/${action}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });

  return (
    <>
      {isPending && <PageSpinner />}
      {isError && <Alert tone="error">Reported ratings couldn't be loaded.</Alert>}
      {decide.error && <Alert tone="error">{decide.error.message}</Alert>}
      {data?.length === 0 && <Empty open={status === 'open'} />}
      <ul className="space-y-4">
        {data?.map((r) => (
          <li key={r.id} className="rounded-2xl bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1 basis-60 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={r.stars} />
                  {r.hidden ? <Tag tone="critical">Hidden</Tag> : <Tag>Showing</Tag>}
                </div>
                <Link
                  to={`/listings/${r.listing.slug}`}
                  title={r.listing.title}
                  className="line-clamp-2 font-semibold hover:underline"
                >
                  {r.listing.title}
                </Link>
                <p className="text-sm text-subtle">
                  By{' '}
                  <Link
                    to={`/admin/users/${r.renter.id}`}
                    className="font-semibold text-ink hover:underline"
                  >
                    {r.renter.fullName}
                  </Link>{' '}
                  about{' '}
                  <Link to={`/admin/users/${r.owner.id}`} className="hover:underline">
                    {r.owner.fullName}
                  </Link>
                  {' · '}
                  {r.request
                    ? `rented for ${formatDayRange(r.request.startDate, r.request.endDate)}`
                    : 'request since deleted'}
                </p>
              </div>
              {status === 'open' && (
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: r.id, action: 'keep' })}
                  >
                    Keep rating
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: r.id, action: 'hide' })}
                  >
                    Hide rating
                  </Button>
                </div>
              )}
            </div>
            {r.comment && (
              <p className="mt-3 rounded-xl bg-white px-3 py-2.5 text-sm">“{r.comment}”</p>
            )}
            {r.report && (
              <p className="mt-3 text-sm">
                <strong>{RATING_REPORT_REASON_LABELS[r.report.reason]}</strong>{' '}
                <span className="text-subtle">
                  reported by{' '}
                  <Link to={`/admin/users/${r.report.by.id}`} className="hover:underline">
                    {r.report.by.fullName}
                  </Link>{' '}
                  · {formatRelativeDays(r.report.at)}
                </span>
                {r.report.details && (
                  <span className="mt-0.5 block text-subtle">{r.report.details}</span>
                )}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
