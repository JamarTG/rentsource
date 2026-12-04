import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ButtonLink, primaryFill } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { DropdownMenu, menuItemClass, menuTriggerClass } from '@/components/ui/DropdownMenu';
import { useAdminQueue } from '@/features/admin/hooks';
import { useCurrentUser, useIsAdmin, useLogout } from '@/features/auth/hooks';
import { parseSearchPath, readFilters, searchHref } from '@/features/listings/useSearchFilters';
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
  CheckCircleIcon,
  ShieldIcon,
  SignOutIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from '@/components/ui/icons';
import { ConfirmEmailBanner } from '@/features/auth/ConfirmEmailBanner';
import { ParishPicker } from '@/features/catalog/ParishPicker';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

const topLink = 'inline-flex items-center gap-1.5 lowercase hover:underline';

const mobileLink = 'flex items-center gap-3 py-3 font-medium lowercase';
const mobileGroup =
  'mt-2 border-t border-line pt-3 text-xs font-semibold uppercase tracking-wide text-subtle';

const mobileIcon = 'size-[1.125rem] shrink-0 text-subtle';

/** Round icon buttons at the right of the top bar (saved, messages, theme). */
const topIconClass =
  'relative flex size-7 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface';

const navIcon = 'size-4 shrink-0 text-subtle';

const menuIcon = 'size-[1.125rem] shrink-0 text-subtle';

/** Staff work areas, shown straight on the top bar for admins. */
const ADMIN_LINKS = [
  { to: '/admin', label: 'Overview', icon: ChartIcon, end: true },
  { to: '/admin/listings', label: 'Review listings', icon: CheckIcon, count: 'pendingListings' },
  { to: '/admin/reports', label: 'Reports', icon: FlagIcon, count: 'openReports' },
  { to: '/admin/users', label: 'Users', icon: UsersIcon },
  {
    to: '/admin/verifications',
    label: 'Verification',
    icon: CheckCircleIcon,
    count: 'pendingVerifications',
  },
  { to: '/admin/packages', label: 'Packages and prices', icon: TagIcon },
] as const;

/** Selected state = ink: the current admin area is bold. */
const activeBold = ({ isActive }: { isActive: boolean }) => (isActive ? 'font-semibold' : '');

function AdminLinks() {
  const queue = useAdminQueue(true);
  return (
    <nav className="flex items-center gap-6" aria-label="Admin">
      {ADMIN_LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={'end' in link}
          className={(state) => `${topLink} ${activeBold(state)}`}
        >
          <link.icon className={navIcon} />
          {link.label}
          {'count' in link && <CountBubble count={queue[link.count]} />}
        </NavLink>
      ))}
    </nav>
  );
}

/** The admin's own menu: just their settings and sign out. */
function AdminAccountMenu({ onSignOut }: { onSignOut: () => void }) {
  return (
    <DropdownMenu
      openOnHover
      align="right"
      triggerClassName={menuTriggerClass}
      label={
        <span className="inline-flex items-center gap-1.5 lowercase">
          <ShieldIcon className={navIcon} />
          Admin
        </span>
      }
    >
      {(close) => (
        <ul className="lowercase">
          <li>
            <Link to="/account" className={menuItemClass}>
              <UserIcon className={menuIcon} />
              Account settings
            </Link>
          </li>
          <li className="mt-1 border-t border-line pt-1">
            <button
              type="button"
              className={`${menuItemClass} lowercase`}
              onClick={() => {
                close();
                onSignOut();
              }}
            >
              <SignOutIcon className={menuIcon} />
              Sign out
            </button>
          </li>
        </ul>
      )}
    </DropdownMenu>
  );
}

function AdminMobileLinks() {
  const queue = useAdminQueue(true);
  return (
    <>
      {ADMIN_LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={'end' in link}
          className={(state) => `${mobileLink} ${activeBold(state)}`}
        >
          <link.icon className={mobileIcon} />
          {link.label}
          {'count' in link && <CountBubble count={queue[link.count]} />}
        </NavLink>
      ))}
    </>
  );
}

function SignOutRow({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mt-1 border-t border-line text-left text-subtle ${mobileLink}`}
    >
      <SignOutIcon className={mobileIcon} />
      Sign out
    </button>
  );
}

function CountBubble({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      key={count}
      className="motion-safe:animate-pop ml-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-400 px-1 text-[0.6875rem] font-bold text-on-accent"
    >
      {count > 99 ? '99+' : count}
      <span className="sr-only"> new</span>
    </span>
  );
}

function HeaderSearch({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const onBrowse = parseSearchPath(location.pathname) !== null;
  const filters = onBrowse ? readFilters(location.pathname, params) : {};
  const currentQ = filters.q ?? '';
  const [text, setText] = useState(currentQ);
  const [focused, setFocused] = useState(false);
  const isAdmin = useIsAdmin();
  useEffect(() => setText(currentQ), [currentQ]);
  const savable =
    onBrowse && !isAdmin
      ? (Object.fromEntries(
          Object.entries(filters).filter(([key]) => key !== 'sort' && key !== 'page'),
        ) as Record<string, string>)
      : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    navigate(searchHref({ ...filters, q: text.trim() || undefined, page: undefined }));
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
          className={`-my-px -mr-px shrink-0 rounded-r-full px-5 font-semibold transition-[filter] duration-100 sm:px-8 ${primaryFill}`}
        >
          Search
        </button>
      </form>
      {focused && !isAdmin && <SavedSearchesMenu onPick={() => setFocused(false)} />}
    </div>
  );
}

export function Header() {
  const { data: user } = useCurrentUser();
  const isAdmin = user?.role === 'admin';
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const { count: unreadMessages } = useUnreadMessages();

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/') });

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      {/* First thing in the sticky header: the top of the screen on every page, even when scrolling. */}
      <ConfirmEmailBanner />
      <div className="hidden border-b border-line md:block">
        {isAdmin ? (
          <Container
            size="wide"
            className="flex h-8 items-center justify-between gap-6 text-[0.8125rem]"
          >
            <AdminLinks />
            <nav className="flex items-center gap-6" aria-label="Site">
              <Link to="/" className={topLink}>
                <SearchIcon className={navIcon} />
                Browse listings
              </Link>
              <Link to="/wanted" className={topLink}>
                <MegaphoneIcon className={navIcon} />
                Wanted
              </Link>
              <AdminAccountMenu onSignOut={handleLogout} />
              <div className="-mx-1 flex items-center gap-1">
                <MessagesIndicator className={topIconClass} />
                <ThemeToggle className={topIconClass} />
              </div>
            </nav>
          </Container>
        ) : (
          <Container size="wide" className="flex h-8 items-center justify-between text-[0.8125rem]">
            <div className="flex items-center gap-5">
              <ParishPicker />
              <p>
                {!user && (
                  <>
                    Hi!{' '}
                    <Link to="/login" className="text-brand-strong underline">
                      Sign in
                    </Link>{' '}
                    or{' '}
                    <Link to="/register" className="text-brand-strong underline">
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
              {user && (
                <>
                  {/* Your activity: what you've got going on, apart from account settings. */}
                  <DropdownMenu
                    openOnHover
                    align="right"
                    triggerClassName={menuTriggerClass}
                    label={
                      <span className="inline-flex items-center gap-1.5 lowercase">
                        <ListingsIcon className={navIcon} />
                        My activity
                        <CountBubble count={unreadMessages} />
                      </span>
                    }
                  >
                    {() => (
                      <ul className="lowercase">
                        <li>
                          <Link to="/my/listings" className={menuItemClass}>
                            <ListingsIcon className="size-[1.125rem] shrink-0 text-subtle" />
                            My listings
                          </Link>
                        </li>
                        <li>
                          <Link to="/my/enquiries" className={menuItemClass}>
                            <InboxIcon className="size-[1.125rem] shrink-0 text-subtle" />
                            Requests
                          </Link>
                        </li>
                        <li>
                          <Link to="/messages" className={menuItemClass}>
                            <ChatIcon className="size-[1.125rem] shrink-0 text-subtle" />
                            Messages
                            <CountBubble count={unreadMessages} />
                          </Link>
                        </li>
                        <li>
                          <Link to="/my/saved" className={menuItemClass}>
                            <HeartIcon className="size-[1.125rem] shrink-0 text-subtle" />
                            Saved
                          </Link>
                        </li>
                      </ul>
                    )}
                  </DropdownMenu>
                  <DropdownMenu
                    openOnHover
                    align="right"
                    triggerClassName={menuTriggerClass}
                    label={
                      <span className="inline-flex items-center gap-1.5 lowercase">
                        <UserIcon className={navIcon} />
                        My account
                      </span>
                    }
                  >
                    {(close) => (
                      <ul className="lowercase">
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
                </>
              )}
              {/* Glance-and-go icons: things with counts or a one-tap action. */}
              <div className="-mx-1 flex items-center gap-1">
                {user && (
                  <>
                    <Link
                      to="/my/saved"
                      className={topIconClass}
                      aria-label="Saved listings"
                      title="Saved"
                    >
                      <HeartIcon className="size-[1.125rem]" />
                    </Link>
                    <MessagesIndicator className={topIconClass} />
                  </>
                )}
                <ThemeToggle className={topIconClass} />
              </div>
            </nav>
          </Container>
        )}
      </div>

      <Container size="wide" className="flex h-16 items-center gap-4 md:h-[4.5rem] md:gap-6">
        <Logo />
        <HeaderSearch className="hidden flex-1 md:flex" />
        <ThemeToggle className="ml-auto size-10 md:hidden" />
        <button
          type="button"
          className="-mr-2 rounded-full p-2 md:hidden"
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
        <nav
          id="mobile-menu"
          className="border-t border-line motion-safe:animate-slide-down md:hidden"
          aria-label="Mobile"
        >
          <Container size="wide" className="flex flex-col py-2">
            {isAdmin ? (
              <>
                <AdminMobileLinks />
                <Link to="/" className={`mt-1 border-t border-line ${mobileLink}`}>
                  <SearchIcon className={mobileIcon} />
                  Browse listings
                </Link>
                <Link to="/wanted" className={mobileLink}>
                  <MegaphoneIcon className={mobileIcon} />
                  Wanted
                </Link>
                <Link to="/messages" className={mobileLink}>
                  <ChatIcon className={mobileIcon} />
                  Messages
                  <CountBubble count={unreadMessages} />
                </Link>
                <Link to="/account" className={mobileLink}>
                  <UserIcon className={mobileIcon} />
                  Account settings
                </Link>
                <SignOutRow onClick={handleLogout} />
              </>
            ) : (
              <>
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
                    <p className={mobileGroup}>My activity</p>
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
                    </Link>
                    <p className={mobileGroup}>My account</p>
                    <Link to="/account" className={mobileLink}>
                      <UserIcon className={mobileIcon} />
                      Account settings
                    </Link>
                    <SignOutRow onClick={handleLogout} />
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
              </>
            )}
          </Container>
        </nav>
      )}
    </header>
  );
}
