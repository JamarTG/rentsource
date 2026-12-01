import { useEffect } from 'react';
import { Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { VerifyEmailBanner } from '@/features/auth/VerifyEmailBanner';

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
 * their own panes (the page itself doesn't scroll, so it never changes size). They render
 * the footer at the end of their scroll area; on phones the page scrolls normally.
 */
function useFullHeight(): boolean {
  return useMatches().some(
    (match) => (match.handle as { fullHeight?: boolean } | undefined)?.fullHeight,
  );
}

export function RootLayout() {
  useHashScroll();
  const fullHeight = useFullHeight();
  return (
    <div className={`flex min-h-dvh flex-col ${fullHeight ? 'lg:h-dvh lg:overflow-hidden' : ''}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <Header />
      <VerifyEmailBanner />
      <main id="main" className={`flex-1 ${fullHeight ? 'lg:min-h-0' : ''}`}>
        <Outlet />
      </main>
      {fullHeight ? (
        <div className="lg:hidden">
          <Footer />
        </div>
      ) : (
        <Footer />
      )}
      <ScrollRestoration />
    </div>
  );
}
