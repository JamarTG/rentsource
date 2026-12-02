import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import {
  formatDate,
  formatDayRange,
  formatJMD,
  formatRelativeDays,
  type AdminUserRequest,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { BackLink } from '@/components/ui/BackLink';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { BanButton } from '@/features/admin/BanButton';
import { MessageUserButton } from '@/features/admin/MessageUserButton';
import { useAdminUser, useConfirmUserEmail } from '@/features/admin/hooks';
import { UserTags } from '@/features/admin/UserTags';
import { StatusBadge } from '@/features/my-listings/StatusBadge';

const HISTORY_LABELS = {
  ban: 'Banned',
  unban: 'Unbanned',
  verify_email: 'Email confirmed by admin',
} as const;

const ORDER_LABELS = {
  pending: 'Not paid yet',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
} as const;

export function AdminUserPage() {
  const id = Number(useParams().id);
  const { data: user, isPending, isError } = useAdminUser(id);
  const confirmEmail = useConfirmUserEmail();

  if (isPending) return <PageSpinner />;

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        before={<BackLink to="/admin/users">Back to users</BackLink>}
        title={
          user ? (
            <span className="flex flex-wrap items-center gap-2">
              {user.fullName} <UserTags user={user} />
            </span>
          ) : (
            'User'
          )
        }
        description={user?.email}
        action={
          user && (
            <div className="flex flex-wrap gap-2">
              <MessageUserButton user={user} />
              <BanButton user={user} size="md" />
            </div>
          )
        }
      />
      {isError && <Alert tone="error">This user couldn't be loaded.</Alert>}
      {user && (
        <div className="space-y-5">
          {user.status === 'suspended' && (
            <Alert
              tone="error"
              title={`Banned ${user.suspendedAt ? formatDate(user.suspendedAt) : ''}`}
            >
              {user.suspensionReason}
            </Alert>
          )}

          <Card>
            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <Fact label="Phone">{user.phone ?? 'Not added'}</Fact>
              <Fact label="Joined">{formatDate(user.createdAt)}</Fact>
              <Fact label="Last signed in">
                {user.lastSignInAt ? formatRelativeDays(user.lastSignInAt) : 'Not recently'}
              </Fact>
              <Fact label="Email">
                {user.emailVerified ? (
                  'Confirmed'
                ) : (
                  <span className="flex flex-wrap items-center gap-2">
                    Not confirmed
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={confirmEmail.isPending}
                      onClick={() => confirmEmail.mutate(user.id)}
                    >
                      Confirm email
                    </Button>
                  </span>
                )}
              </Fact>
            </dl>
            {confirmEmail.error && (
              <Alert tone="error" className="mt-3">
                {confirmEmail.error.message}
              </Alert>
            )}
          </Card>

          <Section title={`Listings (${user.listings.length})`}>
            {user.listings.length === 0 ? (
              <Empty>No listings.</Empty>
            ) : (
              <ul className="divide-y divide-line rounded-xl bg-white">
                {user.listings.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
                    {l.thumbUrl ? (
                      <img src={l.thumbUrl} alt="" className="size-11 rounded-lg object-cover" />
                    ) : (
                      <span className="size-11 rounded-lg bg-surface" />
                    )}
                    <Link
                      to={`/listings/${l.slug}`}
                      className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline"
                    >
                      {l.title}
                    </Link>
                    <StatusBadge status={l.status} />
                    <span className="hidden text-xs text-subtle sm:block">
                      {formatDate(l.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <div className="grid gap-5 lg:grid-cols-2">
            <Section title={`Requests sent (${user.requestsSentList.length})`}>
              <RequestList items={user.requestsSentList} prefix="To" />
            </Section>
            <Section title={`Requests received (${user.requestsReceivedList.length})`}>
              <RequestList items={user.requestsReceivedList} prefix="From" />
            </Section>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Section title="Payments">
              {user.orders.length === 0 ? (
                <Empty>No payments.</Empty>
              ) : (
                <ul className="divide-y divide-line rounded-xl bg-white text-sm">
                  {user.orders.map((o) => (
                    <li key={o.id} className="flex items-center gap-3 px-3 py-2.5">
                      <span className="min-w-0 flex-1 truncate">{o.listingTitle}</span>
                      <Tag tone={o.status === 'paid' ? 'positive' : 'neutral'}>
                        {ORDER_LABELS[o.status]}
                      </Tag>
                      <span className="font-semibold">{formatJMD(o.totalCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Admin history">
              {user.history.length === 0 ? (
                <Empty>No admin actions.</Empty>
              ) : (
                <ul className="divide-y divide-line rounded-xl bg-white text-sm">
                  {user.history.map((h, i) => (
                    <li key={i} className="px-3 py-2.5">
                      <p>
                        <strong>{HISTORY_LABELS[h.type]}</strong> by {h.adminName} ·{' '}
                        <span className="text-subtle">{formatRelativeDays(h.createdAt)}</span>
                      </p>
                      {h.reason && <p className="text-subtle">{h.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      )}
    </Container>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-subtle">{label}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </Card>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-subtle">{children}</p>;
}

function RequestList({ items, prefix }: { items: AdminUserRequest[]; prefix: string }) {
  if (items.length === 0) return <Empty>None.</Empty>;
  return (
    <ul className="divide-y divide-line rounded-xl bg-white text-sm">
      {items.map((r) => (
        <li key={r.id} className="px-3 py-2.5">
          <Link to={`/listings/${r.listing.slug}`} className="font-semibold hover:underline">
            {r.listing.title}
          </Link>
          <p className="text-subtle">
            {prefix} {r.otherPartyName} · needed {formatDayRange(r.startDate, r.endDate)} ·{' '}
            {formatRelativeDays(r.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}
