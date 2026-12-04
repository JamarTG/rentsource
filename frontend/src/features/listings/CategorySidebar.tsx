import type { Category } from '@rentsource/shared';
import { Link } from 'react-router';
import { useCategories } from '@/features/catalog/hooks';

/**
 * "Browse by category" tree. With nothing selected it lists every category; once one is
 * chosen it shows that category (bold when selected) with its subcategories indented.
 * Each shows how many listings match the current search, e.g. "Generators (4)". They're
 * real links (to /rent/<category>/...), so Google can follow them to every category page.
 */
export function CategorySidebar({
  active,
  counts,
  hrefFor,
}: {
  active?: string;
  /** Matching listings per category slug; omitted while results load. */
  counts?: Record<string, number>;
  /** The address for this category with the current filters ('' = all categories). */
  hrefFor: (slug: string) => string;
}) {
  const { data: categories } = useCategories();
  if (!categories) return null;

  const parent: Category | undefined = categories.find(
    (c) => c.slug === active || c.children.some((child) => child.slug === active),
  );

  const item = (label: string, slug: string, selected: boolean, level: 0 | 1 = 0) => {
    const count = slug && counts ? (counts[slug] ?? 0) : null;
    return (
      <li key={slug || 'all'}>
        <Link
          to={hrefFor(slug)}
          preventScrollReset
          aria-current={selected || undefined}
          className={`group block w-full py-1 text-left lowercase ${level ? 'pl-4' : ''} ${selected ? 'font-bold' : ''} ${count === 0 && !selected ? 'text-muted' : ''}`}
        >
          <span className="group-hover:underline">{label}</span>
          {count !== null && (
            <span className="font-normal text-subtle"> ({count.toLocaleString('en-JM')})</span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Browse by category" className="text-sm lowercase">
      <h2 className="mb-2 font-bold">Browse by category</h2>
      <ul>
        {parent ? (
          <>
            {item('All categories', '', false)}
            {item(parent.name, parent.slug, active === parent.slug)}
            {parent.children.map((child) => item(child.name, child.slug, active === child.slug, 1))}
          </>
        ) : (
          categories.map((c) => item(c.name, c.slug, false))
        )}
      </ul>
      <hr className="mt-4 border-dashed border-line" />
    </nav>
  );
}
