import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  formatJMD,
  formatRelativeDays,
  jamaicaToday,
  PRICE_PERIOD_LABELS,
  WANTED_SOON_DAYS,
  type WantedPost,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SearchIcon } from '@/components/ui/icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { PillToggle } from '@/components/ui/PillToggle';
import { SelectMenu } from '@/components/ui/SelectMenu';
import { PageSpinner } from '@/components/ui/Spinner';
import { useIsAdmin } from '@/features/auth/hooks';
import { useCategories, useParishes } from '@/features/catalog/hooks';
import { Pagination } from '@/features/listings/SearchFilters';
import { wantedWhen } from '@/features/wanted/format';
import { useWantedList } from '@/features/wanted/hooks';

const FILTER_KEYS = ['q', 'category', 'parish', 'soon'] as const;

/**
 * Wanted: a dense, eBay-style list rather than cards, so hundreds of posts stay scannable.
 * Search, category (with live counts), parish, "needed this week" and sort all live in the
 * URL, so a filtered view can be shared or bookmarked.
 */
export function WantedPage() {
  const [params, setParams] = useSearchParams();
  const { data: categories } = useCategories();
  const { data: parishes } = useParishes();
  const { data, isPending, isError, isPlaceholderData } = useWantedList(params.toString());
  const isAdmin = useIsAdmin();
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };

  // Search as you type, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() !== q) set('q', search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const filtered = FILTER_KEYS.some((key) => params.get(key));
  const counts = data?.categoryCounts ?? {};
  const postButton = isAdmin ? null : <ButtonLink to="/wanted/new">Post what you need</ButtonLink>;

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Wanted"
        description="Things people are looking to rent. Got one? Reply and offer yours."
        action={postButton}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="flex h-9 min-w-0 items-center rounded-full border border-ink/25 bg-white transition-colors focus-within:border-ink/60 hover:border-ink/40 lg:w-72">
          <SearchIcon className="ml-3.5 size-4 shrink-0 text-ink" />
          <span className="sr-only">Search wanted posts</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="search wanted posts"
            maxLength={100}
            className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base placeholder:text-muted focus:outline-none md:text-sm"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <SelectMenu
            label="Category"
            value={params.get('category') ?? ''}
            onChange={(value) => set('category', value)}
            options={[
              { value: '', label: 'All categories' },
              ...(categories ?? []).map((c) => ({
                value: c.slug,
                label: `${c.name} (${counts[c.slug] ?? 0})`,
              })),
            ]}
          />
          <SelectMenu
            label="Parish"
            value={params.get('parish') ?? ''}
            onChange={(value) => set('parish', value)}
            options={[
              { value: '', label: 'All parishes' },
              ...(parishes ?? []).map((p) => ({ value: p.slug, label: p.name })),
            ]}
          />
          <PillToggle
            checkable
            active={params.get('soon') === '1'}
            onClick={() => set('soon', params.get('soon') ? '' : '1')}
          >
            Needed this week
          </PillToggle>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <p className="text-subtle">
          {data ? `${data.total} ${data.total === 1 ? 'post' : 'posts'}` : ' '}
          {filtered && (
            <button
              type="button"
              onClick={() => setParams({})}
              className="ml-3 font-semibold text-ink underline"
            >
              Clear all
            </button>
          )}
        </p>
        <SelectMenu
          label="Sort"
          align="right"
          value={params.get('sort') ?? ''}
          onChange={(value) => set('sort', value)}
          options={[
            { value: '', label: 'Newest first' },
            { value: 'soonest', label: 'Needed soonest' },
          ]}
          trigger={(current) => (
            <span className="font-semibold lowercase">
              sort: {current?.label ?? 'newest first'}
            </span>
          )}
        />
      </div>

      <div className={`transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {isPending && <PageSpinner />}
        {isError && <Alert tone="error">Couldn't load posts.</Alert>}
        {data?.items.length === 0 && (
          <div className="mt-4 rounded-2xl bg-surface px-6 py-14 text-center">
            <p className="font-semibold">
              {filtered ? 'No one is looking for that right now' : 'Nothing here yet'}
            </p>
            <p className="mt-1 text-sm text-subtle">
              {filtered
                ? 'Try fewer filters, or post what you need so owners can find you.'
                : 'Post what you need and owners who rent it out will reply.'}
            </p>
            {!isAdmin && (
              <ButtonLink to="/wanted/new" variant="secondary" className="mt-4">
                Post what you need
              </ButtonLink>
            )}
          </div>
        )}
        {data && data.items.length > 0 && (
          <ul className="mt-2 divide-y divide-line">
            {data.items.map((post) => (
              <WantedRow key={post.id} post={post} />
            ))}
          </ul>
        )}
        {data && (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => {
              const next = new URLSearchParams(params);
              next.set('page', String(p));
              setParams(next);
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </div>
    </Container>
  );
}

/** Days from today (Jamaica) until a YYYY-MM-DD date. */
function daysUntil(day: string): number {
  return Math.round((Date.parse(day) - Date.parse(jamaicaToday())) / 86_400_000);
}

function neededSoon(post: WantedPost): string | null {
  if (!post.neededFrom) return null;
  const days = daysUntil(post.neededFrom);
  if (days < 0 || days > WANTED_SOON_DAYS) return null;
  if (days === 0) return 'needed today';
  if (days === 1) return 'needed tomorrow';
  return `needed in ${days} days`;
}

function WantedRow({ post }: { post: WantedPost }) {
  const when = wantedWhen(post);
  const soon = neededSoon(post);
  const replies = post.replyCount;
  return (
    <li>
      <Link
        to={`/wanted/${post.id}`}
        className="group -mx-3 flex gap-4 rounded-xl px-3 py-4 hover:bg-surface sm:items-center"
      >
        <div className="min-w-0 flex-1">
          <h2
            className="line-clamp-2 font-semibold leading-snug group-hover:underline"
            title={post.title}
          >
            {post.title}
          </h2>
          <p className="mt-1 text-sm text-subtle">
            {post.category.name} · {post.parish.name}
            {soon ? (
              <>
                {' · '}
                <strong className="font-semibold text-ink">{soon}</strong>
              </>
            ) : (
              when && ` · ${when}`
            )}
          </p>
          <p className="mt-0.5 text-[0.8125rem] text-subtle">
            {post.viewerIsPoster ? (
              <strong className="font-semibold text-brand-strong">Your post</strong>
            ) : (
              post.poster.name
            )}{' '}
            · {formatRelativeDays(post.createdAt)}
            {replies > 0 && ` · ${replies} ${replies === 1 ? 'reply' : 'replies'}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          {post.budgetCents ? (
            <>
              <p className="text-lg font-bold leading-tight">{formatJMD(post.budgetCents)}</p>
              {post.budgetPeriod && (
                <p className="text-[0.8125rem] text-subtle">
                  {PRICE_PERIOD_LABELS[post.budgetPeriod]}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-subtle">open to offers</p>
          )}
        </div>
      </Link>
    </li>
  );
}
