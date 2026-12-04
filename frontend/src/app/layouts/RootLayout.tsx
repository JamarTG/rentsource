import { useEffect } from 'react';
import { Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { ConfirmEmailBanner } from '@/features/auth/ConfirmEmailBanner';

/** Scrolls to `#section` links (e.g. /#categories) after navigation. */
function useHashScroll() {
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, pathname]);
}

/**
 * Routes with `handle: { fullHeight: true }` fill the screen on desktop and scroll inside
 * their own panes (the page itself doesn't scroll, so it never changes size).
 * The footer is always the last thing on the page: pinned under the panes on those routes,
 * and pushed to the bottom of the screen on short pages.
 */
function useFullHeight(): boolean {
  return useMatches().some(
    (match) => (match.handle as { fullHeight?: boolean } | undefined)?.fullHeight,
  );
}

export function RootLayout() {
  useHashScroll();
  const fullHeight = useFullHeight();
  // The matched route, not the URL: /messages/1 → /messages/2 keeps the page (and its state).
  const routeId = useMatches().at(-1)?.id;
  return (
    <div className={`flex min-h-dvh flex-col ${fullHeight ? 'lg:h-dvh lg:overflow-hidden' : ''}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <Header />
      <ConfirmEmailBanner />
      <main
        id="main"
        key={routeId}
        className={`flex-1 motion-safe:animate-page-in ${fullHeight ? 'lg:min-h-0' : ''}`}
      >
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
