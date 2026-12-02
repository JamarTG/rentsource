import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  formatJMD,
  formatRelativeDays,
  LISTING_STATUS_LABELS,
  LISTING_STATUSES,
  type ActivityKind,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  ChatIcon,
  CheckCircleIcon,
  CheckIcon,
  FlagIcon,
  MegaphoneIcon,
  StarIcon,
  WarningIcon,
  XIcon,
  InboxIcon,
  ListingsIcon,
  ShieldIcon,
  TagIcon,
  UserIcon,
} from '@/components/ui/icons';
import { useAdminOverview } from '@/features/admin/hooks';

const KIND_ICONS: Record<ActivityKind, ReactNode> = {
  user_joined: <UserIcon className="size-4" />,
  listing_submitted: <ListingsIcon className="size-4" />,
  request_sent: <InboxIcon className="size-4" />,
  payment_received: <TagIcon className="size-4" />,
  listing_moderated: <CheckIcon className="size-4" />,
  user_moderated: <ShieldIcon className="size-4" />,
  listing_reported: <FlagIcon className="size-4" />,
  listing_auto_hidden: <WarningIcon className="size-4" />,
  reports_dismissed: <FlagIcon className="size-4" />,
  wanted_posted: <MegaphoneIcon className="size-4" />,
  verification_requested: <CheckCircleIcon className="size-4" />,
  verification_decided: <CheckCircleIcon className="size-4" />,
  promotion_granted: <StarIcon className="size-4" />,
  account_deleted: <XIcon className="size-4" />,
  staff_action: <ShieldIcon className="size-4" />,
  conversation_reported: <ChatIcon className="size-4" />,
  rating_posted: <StarIcon className="size-4" />,
  rating_reported: <FlagIcon className="size-4" />,
};

function Stat({
  label,
  value,
  note,
  to,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  to?: string;
}) {
  const body = (
    <>
      <p className="text-sm text-subtle">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {note && <p className="mt-0.5 text-xs text-subtle">{note}</p>}
    </>
  );
  return to ? (
    <Link to={to} className="block rounded-2xl bg-surface p-5 hover:ring-1 hover:ring-ink/30">
      {body}
    </Link>
  ) : (
    <div className="rounded-2xl bg-surface p-5">{body}</div>
  );
}

export function AdminOverviewPage() {
  const { data, isPending, isError } = useAdminOverview();

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader title="Admin overview" description="Everything happening on the site." />
      {isPending && <PageSpinner />}
      {isError && <Alert tone="error">The overview couldn't be loaded.</Alert>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
            <Stat
              label="Waiting for review"
              value={data.listings.pending_review}
              note="Approve or reject"
              to="/admin/listings"
            />
            <Stat
              label="Open reports"
              value={data.openReports}
              note="Listings flagged by users"
              to="/admin/reports"
            />
            <Stat
              label="Verification requests"
              value={data.pendingVerifications}
              note="Call, take payment, approve"
              to="/admin/verifications"
            />
            <Stat label="Live listings" value={data.listings.active} />
            <Stat
              label="Users"
              value={data.users.total}
              note={`${data.users.newThisWeek} new this week`}
              to="/admin/users"
            />
            <Stat
              label="Banned users"
              value={data.users.banned}
              to="/admin/users?status=suspended"
            />
            <Stat label="Requests" value={data.requestsThisWeek} note="Last 7 days" />
            <Stat
              label="Payments"
              value={formatJMD(data.revenueThisMonthCents)}
              note="Last 30 days"
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
            <Card>
              <h2 className="text-lg font-bold">Recent activity</h2>
              {data.activity.length === 0 ? (
                <p className="mt-2 text-sm text-subtle">Nothing yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line rounded-xl bg-white">
                  {data.activity.map((item, index) => (
                    <li key={`${item.kind}-${item.at}-${index}`}>
                      <ActivityRow
                        icon={KIND_ICONS[item.kind]}
                        text={item.text}
                        when={formatRelativeDays(item.at)}
                        link={item.link}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="text-lg font-bold">Listings</h2>
              <ul className="mt-3 space-y-1.5 text-sm">
                {LISTING_STATUSES.map((status) => (
                  <li key={status}>
                    <Link
                      to={`/admin/listings?status=${status}`}
                      className="flex justify-between gap-3 hover:underline"
                    >
                      <span>{LISTING_STATUS_LABELS[status]}</span>
                      <span className="font-semibold">{data.listings[status]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </Container>
  );
}

function ActivityRow({
  icon,
  text,
  when,
  link,
}: {
  icon: ReactNode;
  text: string;
  when: string;
  link: string | null;
}) {
  const content = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-subtle">
        {icon}
      </span>
      <span className="line-clamp-2 min-w-0 flex-1 text-sm" title={text}>
        {text}
      </span>
      <span className="shrink-0 text-xs text-subtle">{when}</span>
    </>
  );
  return link ? (
    <Link to={link} className="flex items-center gap-3 px-3 py-2.5 hover:bg-surface/60">
      {content}
    </Link>
  ) : (
    <div className="flex items-center gap-3 px-3 py-2.5">{content}</div>
  );
}
