import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatDate, formatRelativeDays, type AdminUserSummary } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PillRow, PillToggle } from '@/components/ui/PillToggle';
import { PageSpinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { BanButton } from '@/features/admin/BanButton';
import { useAdminUsers } from '@/features/admin/hooks';
import { UserTags } from '@/features/admin/UserTags';
import { Pagination } from '@/features/listings/SearchFilters';

const FILTERS = [
  { value: '', label: 'Everyone' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Banned' },
  { value: 'deleted', label: 'Deleted' },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  const { data, isPending, isError, isPlaceholderData } = useAdminUsers({ q, status, page });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() === q) return;
      const next = new URLSearchParams(params);
      if (search.trim()) next.set('q', search.trim());
      else next.delete('q');
      next.delete('page');
      setParams(next, { replace: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [search, q, params, setParams]);

  const setFilter = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set('status', value);
    else next.delete('status');
    next.delete('page');
    setParams(next);
  };

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader title="Users" description="Everyone with an account, and what they're doing." />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <TextField
          label="Search"
          placeholder="Name, email or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-80"
        />
        <PillRow label="Account status">
          {FILTERS.map((f) => (
            <PillToggle
              key={f.value}
              active={status === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </PillToggle>
          ))}
        </PillRow>
      </div>

      <div className={`mt-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {isPending && <PageSpinner />}
        {isError && <Alert tone="error">Users couldn't be loaded.</Alert>}
        {data && <p className="mb-3 text-sm text-subtle">{plural(data.total, 'user')}</p>}
        {data?.items.length === 0 && (
          <p className="py-10 text-center text-subtle">No users match.</p>
        )}
        <ul className="space-y-3">
          {data?.items.map((user) => (
            <UserRow key={user.id} user={user} />
          ))}
        </ul>
        {data && (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => {
              const next = new URLSearchParams(params);
              next.set('page', String(p));
              setParams(next);
            }}
          />
        )}
      </div>
    </Container>
  );
}

function UserRow({ user }: { user: AdminUserSummary }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-surface p-4">
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/admin/users/${user.id}`}
            title={user.fullName}
            className="min-w-0 max-w-full truncate font-semibold hover:underline"
          >
            {user.fullName}
          </Link>
          <UserTags user={user} />
        </div>
        <p className="truncate text-sm text-subtle">{user.email}</p>
        {user.status === 'suspended' && user.suspensionReason && (
          <p className="mt-1 text-sm">Banned: {user.suspensionReason}</p>
        )}
      </div>
      <dl className="grid grid-cols-3 gap-x-6 text-sm">
        <div>
          <dt className="text-xs text-subtle">Listings</dt>
          <dd className="font-semibold">
            {user.listingCount}
            {user.liveListingCount > 0 && (
              <span className="font-normal text-subtle"> ({user.liveListingCount} live)</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-subtle">Requests sent</dt>
          <dd className="font-semibold">{user.requestsSent}</dd>
        </div>
        <div>
          <dt className="text-xs text-subtle">Received</dt>
          <dd className="font-semibold">{user.requestsReceived}</dd>
        </div>
      </dl>
      <div className="text-sm text-subtle sm:w-40">
        <p>Joined {formatDate(user.createdAt)}</p>
        <p>
          {user.lastSignInAt
            ? `Signed in ${formatRelativeDays(user.lastSignInAt)}`
            : 'Not signed in recently'}
        </p>
      </div>
      <div className="flex gap-2">
        <ButtonLink to={`/admin/users/${user.id}`} variant="secondary" size="sm">
          View
        </ButtonLink>
        <BanButton user={user} />
      </div>
    </li>
  );
}
