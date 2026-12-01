import { Link, useSearchParams } from 'react-router';
import { formatRelativeDays, type WantedPost } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { useCategories, useParishes } from '@/features/catalog/hooks';
import { Pagination } from '@/features/listings/SearchFilters';
import { wantedBudget, wantedWhen } from '@/features/wanted/format';
import { useWantedList } from '@/features/wanted/hooks';

const select =
  'h-9 rounded-full border border-ink/25 bg-white px-3 text-sm font-medium text-ink/75 hover:border-ink/40 focus:border-ink/60 focus:outline-none';

export function WantedPage() {
  const [params, setParams] = useSearchParams();
  const { data: categories } = useCategories();
  const { data: parishes } = useParishes();
  const { data, isPending, isError, isPlaceholderData } = useWantedList(params.toString());

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Wanted"
        description="Things people are looking to rent."
        action={<ButtonLink to="/wanted/new">Post what you need</ButtonLink>}
      />
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Category"
          className={select}
          value={params.get('category') ?? ''}
          onChange={(e) => set('category', e.target.value)}
        >
          <option value="">All categories</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Parish"
          className={select}
          value={params.get('parish') ?? ''}
          onChange={(e) => set('parish', e.target.value)}
        >
          <option value="">All parishes</option>
          {parishes?.map((p) => (
            <option key={p.id} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className={`mt-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {isPending && <PageSpinner />}
        {isError && <Alert tone="error">Couldn't load posts.</Alert>}
        {data?.items.length === 0 && (
          <div className="rounded-2xl bg-surface px-6 py-14 text-center">
            <p className="font-semibold">Nothing here yet</p>
            <ButtonLink to="/wanted/new" variant="secondary" className="mt-4">
              Post what you need
            </ButtonLink>
          </div>
        )}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data?.items.map((post) => (
            <WantedCard key={post.id} post={post} />
          ))}
        </ul>
        {data && (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => set('page', String(p))}
          />
        )}
      </div>
    </Container>
  );
}

function WantedCard({ post }: { post: WantedPost }) {
  const budget = wantedBudget(post);
  const when = wantedWhen(post);
  return (
    <li>
      <Link
        to={`/wanted/${post.id}`}
        className="flex h-full flex-col rounded-2xl bg-surface p-4 transition-colors hover:ring-1 hover:ring-ink/30"
      >
        <span className="flex flex-wrap gap-1.5">
          <Tag>{post.category.name}</Tag>
          {post.viewerIsPoster && <Tag tone="positive">Yours</Tag>}
        </span>
        <h2 className="mt-2 line-clamp-2 font-semibold leading-snug">{post.title}</h2>
        {budget && <p className="mt-1 font-bold">Up to {budget}</p>}
        <p className="mt-1 text-sm text-subtle">
          {post.parish.name}
          {when && ` · ${when}`}
        </p>
        <p className="mt-auto pt-3 text-xs text-subtle">
          {post.poster.name} · {formatRelativeDays(post.createdAt)}
          {post.replyCount > 0 &&
            ` · ${post.replyCount} ${post.replyCount === 1 ? 'reply' : 'replies'}`}
        </p>
      </Link>
    </li>
  );
}
