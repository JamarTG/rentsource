import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { DropdownMenu, menuItemClass } from '@/components/ui/DropdownMenu';
import { useCurrentUser, useLogout } from '@/features/auth/hooks';
import { useNewRequestCount } from '@/features/enquiries/hooks';
import { NotificationBell } from '@/features/enquiries/NotificationBell';
import { MessagesIndicator } from '@/features/messages/MessagesIndicator';
import { useUnreadMessages } from '@/features/messages/hooks';
import { SavedSearchesMenu, SaveSearchToggle } from '@/features/saved-searches/SearchBarSaved';
import {
  InboxIcon,
  ListingsIcon,
  MegaphoneIcon,
  PlusCircleIcon,
  SearchIcon,
  ChartIcon,
  ChatIcon,
  FlagIcon,
  HeartIcon,
  CheckIcon,
  ShieldIcon,
  SignOutIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from '@/components/ui/icons';
import { ParishPicker } from '@/features/catalog/ParishPicker';
import { Logo } from './Logo';

const topLink = 'inline-flex items-center gap-1.5 lowercase hover:underline';

const mobileLink = 'flex items-center gap-3 py-3 font-medium lowercase';

const mobileIcon = 'size-[1.125rem] shrink-0 text-subtle';

const menuTrigger =
  '-mx-2 rounded-full px-2 py-1 transition-colors hover:bg-surface hover:no-underline aria-expanded:bg-surface';

const navIcon = 'size-4 shrink-0 text-subtle';

const adminIcon = 'size-[1.125rem] shrink-0 text-subtle';

function AdminMenu() {
  return (
    <DropdownMenu
      openOnHover
      align="right"
      triggerClassName={menuTrigger}
      label={
        <span className="inline-flex items-center gap-1.5 lowercase">
          <ShieldIcon className={navIcon} />
          Admin
        </span>
      }
    >
      {() => (
        <ul className="lowercase">
          <li>
            <Link to="/admin" className={menuItemClass}>
              <ChartIcon className={adminIcon} />
              Overview
            </Link>
          </li>
          <li>
            <Link to="/admin/listings" className={menuItemClass}>
              <CheckIcon className={adminIcon} />
              Review listings
            </Link>
          </li>
          <li>
            <Link to="/admin/reports" className={menuItemClass}>
              <FlagIcon className={adminIcon} />
              Reports
            </Link>
          </li>
          <li>
            <Link to="/admin/users" className={menuItemClass}>
              <UsersIcon className={adminIcon} />
              Users
            </Link>
          </li>
          <li>
            <Link to="/admin/packages" className={menuItemClass}>
              <TagIcon className={adminIcon} />
              Packages and prices
            </Link>
          </li>
        </ul>
      )}
    </DropdownMenu>
  );
}

function CountBubble({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-400 px-1 text-[0.6875rem] font-bold text-ink">
      {count > 99 ? '99+' : count}
      <span className="sr-only"> new</span>
    </span>
  );
}

function HeaderSearch({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const onBrowse = location.pathname === '/';
  const currentQ = onBrowse ? (params.get('q') ?? '') : '';
  const [text, setText] = useState(currentQ);
  const [focused, setFocused] = useState(false);
  useEffect(() => setText(currentQ), [currentQ]);
  const savable = onBrowse
    ? Object.fromEntries(
        [...params.entries()].filter(([key, value]) => value && key !== 'sort' && key !== 'page'),
      )
    : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = new URLSearchParams(onBrowse ? params : undefined);
    const q = text.trim();
    if (q) next.set('q', q);
    else next.delete('q');
    next.delete('page');
    navigate({ pathname: '/', search: next.toString() });
  };

  return (
    <div className={`relative min-w-0 max-w-4xl ${className}`}>
      <form
        role="search"
        onSubmit={(event) => {
          submit(event);
          setFocused(false);
        }}
        className="flex h-10 min-w-0 flex-1 items-stretch rounded-full border border-ink/25 bg-white transition-colors focus-within:border-ink/60 hover:border-ink/40"
      >
        <div className="flex min-w-0 flex-1 items-center">
          <svg
            className="ml-4 size-4 shrink-0 text-ink"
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
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => e.key === 'Escape' && setFocused(false)}
            placeholder="search for anything to rent"
            maxLength={100}
            className="h-full min-w-0 flex-1 bg-transparent pl-3 pr-3 text-base text-ink md:text-sm placeholder:text-muted focus:outline-none"
          />
        </div>
        <SaveSearchToggle query={savable} />
        <button
          type="submit"
          className="-my-px -mr-px shrink-0 rounded-r-full bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700 sm:px-8"
        >
          Search
        </button>
      </form>
      {focused && <SavedSearchesMenu onPick={() => setFocused(false)} />}
    </div>
  );
}

export function Header() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const newRequests = useNewRequestCount();
  const { count: unreadMessages } = useUnreadMessages();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/') });

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="hidden border-b border-line md:block">
        <Container size="wide" className="flex h-8 items-center justify-between text-[0.8125rem]">
          <div className="flex items-center gap-5">
            <ParishPicker />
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
          </div>
          <nav className="flex items-center gap-6" aria-label="Account">
            <Link to="/" className={topLink}>
              <SearchIcon className={navIcon} />
              Browse listings
            </Link>
            <Link to="/wanted" className={topLink}>
              <MegaphoneIcon className={navIcon} />
              Wanted
            </Link>
            <Link to="/my/listings/new" className={topLink}>
              <PlusCircleIcon className={navIcon} />
              List an item
            </Link>
            {user?.role === 'admin' && <AdminMenu />}
            {user && (
              <>
                <DropdownMenu
                  openOnHover
                  align="right"
                  triggerClassName={menuTrigger}
                  label={
                    <span className="inline-flex items-center gap-1.5 lowercase">
                      <UserIcon className={navIcon} />
                      My account
                      <CountBubble count={newRequests} />
                    </span>
                  }
                >
                  {(close) => (
                    <ul className="lowercase">
                      <li>
                        <Link to="/my/listings" className={menuItemClass}>
                          <ListingsIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          My listings
                        </Link>
                      </li>
                      <li>
                        <Link to="/messages" className={menuItemClass}>
                          <ChatIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          <span className="flex-1">Messages</span>
                          <CountBubble count={unreadMessages} />
                        </Link>
                      </li>
                      <li>
                        <Link to="/my/saved" className={menuItemClass}>
                          <HeartIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          Saved
                        </Link>
                      </li>
                      <li>
                        <Link to="/my/enquiries" className={menuItemClass}>
                          <InboxIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          <span className="flex-1">Requests</span>
                          <CountBubble count={newRequests} />
                        </Link>
                      </li>
                      <li>
                        <Link to="/my/listings/new" className={menuItemClass}>
                          <PlusCircleIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          List an item
                        </Link>
                      </li>
                      <li>
                        <Link to="/account" className={menuItemClass}>
                          <UserIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          Account settings
                        </Link>
                      </li>
                      <li className="mt-1 border-t border-line pt-1">
                        <button
                          type="button"
                          className={`${menuItemClass} lowercase`}
                          onClick={() => {
                            close();
                            handleLogout();
                          }}
                        >
                          <SignOutIcon className="size-[1.125rem] shrink-0 text-subtle" />
                          Sign out
                        </button>
                      </li>
                    </ul>
                  )}
                </DropdownMenu>
                <MessagesIndicator />
                <NotificationBell />
              </>
            )}
          </nav>
        </Container>
      </div>

      <Container size="wide" className="flex h-16 items-center gap-4 md:h-[4.5rem] md:gap-6">
        <Logo />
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
              <PlusCircleIcon className="size-4" />
              List an item
            </ButtonLink>
            <Link to="/" className={mobileLink}>
              <SearchIcon className={mobileIcon} />
              Browse listings
            </Link>
            <Link to="/wanted" className={mobileLink}>
              <MegaphoneIcon className={mobileIcon} />
              Wanted
            </Link>
            {user ? (
              <>
                <Link to="/my/listings" className={mobileLink}>
                  <ListingsIcon className={mobileIcon} />
                  My listings
                </Link>
                <Link to="/messages" className={mobileLink}>
                  <ChatIcon className={mobileIcon} />
                  Messages
                  <CountBubble count={unreadMessages} />
                </Link>
                <Link to="/my/saved" className={mobileLink}>
                  <HeartIcon className={mobileIcon} />
                  Saved
                </Link>
                <Link to="/my/enquiries" className={mobileLink}>
                  <InboxIcon className={mobileIcon} />
                  Requests
                  <CountBubble count={newRequests} />
                </Link>
                <Link to="/account" className={mobileLink}>
                  <UserIcon className={mobileIcon} />
                  Account settings
                </Link>
                {user.role === 'admin' && (
                  <>
                    <Link to="/admin" className={mobileLink}>
                      <ChartIcon className={mobileIcon} />
                      Overview
                    </Link>
                    <Link to="/admin/listings" className={mobileLink}>
                      <CheckIcon className={mobileIcon} />
                      Review listings
                    </Link>
                    <Link to="/admin/reports" className={mobileLink}>
                      <FlagIcon className={mobileIcon} />
                      Reports
                    </Link>
                    <Link to="/admin/users" className={mobileLink}>
                      <UsersIcon className={mobileIcon} />
                      Users
                    </Link>
                    <Link to="/admin/packages" className={mobileLink}>
                      <TagIcon className={mobileIcon} />
                      Packages and prices
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`mt-1 border-t border-line text-left text-subtle ${mobileLink}`}
                >
                  <SignOutIcon className={mobileIcon} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className={mobileLink}>
                  <UserIcon className={mobileIcon} />
                  Sign in
                </Link>
                <Link to="/register" className={mobileLink}>
                  <PlusCircleIcon className={mobileIcon} />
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
