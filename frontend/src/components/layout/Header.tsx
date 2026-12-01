import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { DropdownMenu, menuItemClass } from '@/components/ui/DropdownMenu';
import { useCurrentUser, useLogout } from '@/features/auth/hooks';
import { useCategories } from '@/features/catalog/hooks';
import { useNewRequestCount } from '@/features/enquiries/hooks';
import { NotificationBell } from '@/features/enquiries/NotificationBell';
import { BRAND } from '@rentsource/shared';
import { Logo } from './Logo';

const topLink = 'hover:underline';

/** Small count bubble, e.g. new requests. */
function CountBubble({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-400 px-1 text-[0.6875rem] font-bold text-ink">
      {count > 99 ? '99+' : count}
      <span className="sr-only"> new</span>
    </span>
  );
}

/**
 * Site search with a category selector inside the bar (eBay-style). On the browse page it
 * keeps the other filters and only changes keywords and category; elsewhere it starts fresh.
 */
function HeaderSearch({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { data: categories } = useCategories();
  const onBrowse = location.pathname === '/';
  const currentQ = onBrowse ? (params.get('q') ?? '') : '';
  const currentCategory = onBrowse ? (params.get('category') ?? '') : '';
  const [text, setText] = useState(currentQ);
  const [category, setCategory] = useState(currentCategory);
  useEffect(() => setText(currentQ), [currentQ]);
  useEffect(() => setCategory(currentCategory), [currentCategory]);

  // A subcategory picked from the sidebar isn't in the top-level list; show its parent.
  const topLevel = categories?.find(
    (c) => c.slug === category || c.children.some((s) => s.slug === category),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = new URLSearchParams(onBrowse ? params : undefined);
    const q = text.trim();
    if (q) next.set('q', q);
    else next.delete('q');
    if (category) next.set('category', category);
    else next.delete('category');
    next.delete('page');
    navigate({ pathname: '/', search: next.toString() });
  };

  return (
    <form
      role="search"
      onSubmit={submit}
      className={`flex min-w-0 items-center gap-3 ${className}`}
    >
      <div className="flex h-11 min-w-0 flex-1 items-center rounded-full border-2 border-ink bg-white">
        <svg
          className="ml-4 size-5 shrink-0 text-subtle"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <label htmlFor="site-search" className="sr-only">
          Search for an item to rent
        </label>
        <input
          id="site-search"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search for anything to rent"
          maxLength={100}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base focus:outline-none"
        />
        <label htmlFor="site-search-category" className="sr-only">
          Category
        </label>
        <select
          id="site-search-category"
          value={topLevel?.slug ?? category}
          onChange={(e) => setCategory(e.target.value)}
          className="hidden h-full max-w-48 shrink-0 cursor-pointer rounded-r-full border-l border-line bg-transparent pl-4 pr-4 text-sm text-subtle focus:outline-none lg:block"
        >
          <option value="">All categories</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        className="h-11 shrink-0 rounded-full bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700 sm:px-10"
      >
        Search
      </button>
    </form>
  );
}

/** "Browse by category ⌄" next to the logo, like eBay's "Shop by category". */
function CategoryMenu() {
  const { data: categories } = useCategories();
  return (
    <DropdownMenu
      label={
        <span className="text-left text-sm leading-tight text-subtle">
          Browse by
          <br />
          category
        </span>
      }
      className="hidden shrink-0 lg:block"
    >
      {() => (
        <ul>
          {categories?.map((c) => (
            <li key={c.id}>
              <Link to={`/?category=${c.slug}`} className={menuItemClass}>
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DropdownMenu>
  );
}

export function Header() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const newRequests = useNewRequestCount();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/') });

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      {/* Top bar: sign-in prompt (signed out only) and account links. */}
      <div className="hidden border-b border-line md:block">
        <Container size="wide" className="flex h-8 items-center justify-between text-[0.8125rem]">
          <p>
            {!user && (
              <>
                Hi!{' '}
                <Link to="/login" className="text-brand-700 underline">
                  Sign in
                </Link>{' '}
                or{' '}
                <Link to="/register" className="text-brand-700 underline">
                  register
                </Link>
              </>
            )}
          </p>
          <nav className="flex items-center gap-6" aria-label="Account">
            <Link to="/my/listings/new" className={topLink}>
              List an item
            </Link>
            {user && (
              <>
                <Link to="/my/enquiries" className={`inline-flex items-center ${topLink}`}>
                  Requests
                  <CountBubble count={newRequests} />
                </Link>
                <NotificationBell />
                <DropdownMenu label={`My ${BRAND.name}`} align="right">
                  {(close) => (
                    <ul>
                      <li>
                        <Link to="/my/listings" className={menuItemClass}>
                          My listings
                        </Link>
                      </li>
                      <li>
                        <Link to="/my/enquiries" className={menuItemClass}>
                          Requests received
                          <CountBubble count={newRequests} />
                        </Link>
                      </li>
                      <li>
                        <Link to="/my/enquiries/sent" className={menuItemClass}>
                          Requests sent
                        </Link>
                      </li>
                      <li>
                        <Link to="/account" className={menuItemClass}>
                          Account settings
                        </Link>
                      </li>
                      {user.role === 'admin' && (
                        <li>
                          <Link to="/admin/listings" className={menuItemClass}>
                            Admin
                          </Link>
                        </li>
                      )}
                      <li className="mt-1 border-t border-line pt-1">
                        <button
                          type="button"
                          className={menuItemClass}
                          onClick={() => {
                            close();
                            handleLogout();
                          }}
                        >
                          Sign out
                        </button>
                      </li>
                    </ul>
                  )}
                </DropdownMenu>
              </>
            )}
          </nav>
        </Container>
      </div>

      {/* Main row: logo, category menu, search. */}
      <Container size="wide" className="flex h-16 items-center gap-4 md:h-[4.5rem] md:gap-6">
        <Logo />
        <CategoryMenu />
        <HeaderSearch className="hidden flex-1 md:flex" />
        <button
          type="button"
          className="-mr-2 ml-auto rounded-full p-2 md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg
            className="size-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </Container>

      <Container size="wide" className="pb-3 md:hidden">
        <HeaderSearch />
      </Container>

      {menuOpen && (
        <nav id="mobile-menu" className="border-t border-line md:hidden" aria-label="Mobile">
          <Container size="wide" className="flex flex-col py-2">
            <ButtonLink to="/my/listings/new" className="my-2">
              List an item
            </ButtonLink>
            <Link to="/" className="py-3 font-medium">
              Browse
            </Link>
            {user ? (
              <>
                <Link to="/my/listings" className="py-3 font-medium">
                  My listings
                </Link>
                <Link to="/my/enquiries" className="inline-flex items-center py-3 font-medium">
                  Requests received
                  <CountBubble count={newRequests} />
                </Link>
                <Link to="/my/enquiries/sent" className="py-3 font-medium">
                  Requests sent
                </Link>
                <Link to="/account" className="py-3 font-medium">
                  Account settings
                </Link>
                {user.role === 'admin' && (
                  <Link to="/admin/listings" className="py-3 font-medium">
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-3 text-left font-medium text-subtle"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="py-3 font-medium">
                  Sign in
                </Link>
                <Link to="/register" className="py-3 font-medium">
                  Register
                </Link>
              </>
            )}
          </Container>
        </nav>
      )}
    </header>
  );
}
