import { useEffect, useRef, useState } from 'react';
import { BRAND } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { Footer } from '@/components/layout/Footer';
import { CategorySidebar } from '@/features/listings/CategorySidebar';
import {
  AllFilters,
  FilterPills,
  SortControl,
  ViewToggle,
  type ViewMode,
} from '@/features/listings/FilterControls';
import { useListingSearch } from '@/features/listings/hooks';
import { ListingGrid, ListingGridSkeleton, ListingList } from '@/features/listings/ListingCard';
import { FilterDrawer, Pagination } from '@/features/listings/SearchFilters';
import { useSearchFilters } from '@/features/listings/useSearchFilters';
import { SaveSearchButton } from '@/features/saved-searches/SaveSearchButton';

const VIEW_KEY = 'rentsource:view';

/** Remembered per browser; falls back to grid if storage is unavailable. */
function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const update = (next: ViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* private mode etc.: not remembered, still works */
    }
  };
  return [mode, update];
}

/**
 * The first screen visitors see: category tree on the left, filter buttons above the
 * results, and a grid (or list) of every live listing.
 */
export function HomePage() {
  const { filters, apiQuery, update, clear, activeCount } = useSearchFilters();
  const { data, isPending, isError, isPlaceholderData } = useListingSearch(apiQuery);
  const [allFiltersOpen, setAllFiltersOpen] = useState(false);
  const [view, setView] = useViewMode();
  const filtered = Boolean(filters.q || filters.category || activeCount);

  const resultsPane = useRef<HTMLDivElement>(null);
  const scrollToTop = () => {
    resultsPane.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };
  // New category, filters or search: start at the top of the results.
  useEffect(scrollToTop, [apiQuery]);

  const changePage = (page: number) => {
    update({ page: String(page) });
  };
  const categoryNav = (
    <CategorySidebar
      active={filters.category}
      counts={data?.categoryCounts}
      onSelect={(category) => update({ category })}
    />
  );

  return (
    <Container size="wide" className="py-5 sm:py-6 lg:flex lg:h-full lg:flex-col lg:pb-0">
      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10">
        <aside className="scrollbar-brand hidden lg:block lg:overflow-y-auto lg:pb-6 lg:pr-2">
          {categoryNav}
        </aside>

        <div className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
          <FilterPills
            filters={filters}
            onChange={update}
            onOpenAll={() => setAllFiltersOpen(true)}
            activeCount={activeCount}
          />

          <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-sm text-subtle">
              {data
                ? `${data.total.toLocaleString('en-JM')} ${data.total === 1 ? 'result' : 'results'}`
                : ' '}
              {filters.q && (
                <>
                  {' '}
                  for <strong className="text-ink">“{filters.q}”</strong>
                </>
              )}
              {filtered && (
                <button
                  type="button"
                  onClick={clear}
                  className="ml-3 hidden font-medium text-ink underline lg:inline"
                >
                  Clear all
                </button>
              )}
            </p>
            <div className="flex items-center gap-4">
              <SaveSearchButton filters={filters} />
              <SortControl
                value={filters.sort}
                hasQuery={Boolean(filters.q)}
                onChange={(sort) => update({ sort })}
              />
              <ViewToggle value={view} onChange={setView} />
            </div>
          </div>

          {/* On desktop only this area scrolls; its scrollbar space is always reserved so
              switching categories never changes the layout width. */}
          <div
            id="results"
            ref={resultsPane}
            className={`scrollbar-brand mt-4 transition-opacity lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-2 lg:pr-3 lg:[scrollbar-gutter:stable] ${isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {isError && (
              <Alert tone="error">Listings couldn't be loaded. Please refresh the page.</Alert>
            )}
            {isPending && <ListingGridSkeleton />}
            {data && data.featured.length > 0 && (
              <section
                aria-labelledby="featured-heading"
                className="mb-8 rounded-2xl bg-surface p-4 sm:p-5"
              >
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 id="featured-heading" className="text-lg font-bold">
                    Featured
                  </h2>
                  <span className="text-xs text-subtle">Sponsored listings</span>
                </div>
                <ListingGrid listings={data.featured} />
              </section>
            )}
            {data && data.items.length > 0 && (
              <>
                {view === 'grid' ? (
                  <ListingGrid listings={data.items} />
                ) : (
                  <ListingList listings={data.items} />
                )}
                <Pagination page={data.page} totalPages={data.totalPages} onChange={changePage} />
              </>
            )}
            {data && data.items.length === 0 && <EmptyState filtered={filtered} onClear={clear} />}
            <section className="mt-14 flex flex-col items-start gap-4 rounded-2xl bg-surface p-6 sm:p-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold">Got something sitting idle?</h2>
                <p className="mt-1 text-subtle">
                  List it on {BRAND.name} and earn from people who need it for a day, a weekend or
                  an event.
                </p>
              </div>
              <ButtonLink to="/my/listings/new" size="lg" className="shrink-0">
                List an item
              </ButtonLink>
            </section>
            {/* On desktop the page doesn't scroll, so the footer lives at the end of the results. */}
            <div className="mt-10 hidden lg:block">
              <Footer />
            </div>
          </div>
        </div>
      </div>

      <FilterDrawer
        open={allFiltersOpen}
        onClose={() => setAllFiltersOpen(false)}
        resultCount={data?.total}
        title="Filters"
        onClear={filtered ? clear : undefined}
      >
        <AllFilters filters={filters} onChange={update} categoryNav={categoryNav} />
      </FilterDrawer>
    </Container>
  );
}

function EmptyState({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  return (
    <div className="rounded-2xl bg-surface px-6 py-14 text-center">
      {filtered ? (
        <>
          <h2 className="text-lg font-semibold">No items match your search</h2>
          <p className="mt-1 text-subtle">Try different words, another parish, or fewer filters.</p>
          <button type="button" onClick={onClear} className="mt-4 font-semibold underline">
            Clear all filters
          </button>
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold">No items listed yet</h2>
          <p className="mt-1 text-subtle">Be one of the first to list something for rent.</p>
          <ButtonLink to="/my/listings/new" className="mt-4">
            List an item
          </ButtonLink>
        </>
      )}
    </div>
  );
}
