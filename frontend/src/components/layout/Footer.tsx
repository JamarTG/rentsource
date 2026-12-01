import { Link } from 'react-router';
import { BRAND } from '@rentsource/shared';
import { Container } from '@/components/ui/Container';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="mt-auto bg-surface">
      <Container size="wide" className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-subtle">{BRAND.description}</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Explore</h2>
          <ul className="mt-3 space-y-2 text-sm text-subtle">
            <li>
              <Link to="/" className="hover:text-ink hover:underline">
                Browse items
              </Link>
            </li>
            <li>
              <Link to="/my/listings/new" className="hover:text-ink hover:underline">
                List an item
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Your account</h2>
          <ul className="mt-3 space-y-2 text-sm text-subtle">
            <li>
              <Link to="/register" className="hover:text-ink hover:underline">
                Create an account
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-ink hover:underline">
                Sign in
              </Link>
            </li>
            <li>
              <Link to="/my/listings" className="hover:text-ink hover:underline">
                My listings
              </Link>
            </li>
            <li>
              <Link to="/account" className="hover:text-ink hover:underline">
                Account settings
              </Link>
            </li>
          </ul>
        </div>
      </Container>
      <div className="border-t border-line">
        <Container size="wide" className="py-4 text-xs text-subtle">
          © {new Date().getFullYear()} {BRAND.name}. Prices in Jamaican dollars (JMD).
        </Container>
      </div>
    </footer>
  );
}
