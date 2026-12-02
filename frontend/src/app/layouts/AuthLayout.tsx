import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { BRAND } from '@rentsource/shared';
import { Container } from '@/components/ui/Container';
import { Logo } from '@/components/layout/Logo';

/**
 * Minimal frame for sign-in related pages: just the logo (which links home), no search
 * bar or account navigation, so the form is the only thing to focus on.
 */
export function AuthLayout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <Container size="wide" className="flex h-16 items-center">
          <Logo />
        </Container>
      </header>
      <main id="main" key={pathname} className="flex-1 motion-safe:animate-page-in">
        <Outlet />
      </main>
      <footer>
        <Container size="wide" className="py-6 text-center text-xs text-subtle">
          © {new Date().getFullYear()} {BRAND.name}
        </Container>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
