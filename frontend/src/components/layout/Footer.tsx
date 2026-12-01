import { Link } from 'react-router';
import { BRAND } from '@rentsource/shared';
import { Container } from '@/components/ui/Container';

export function Footer() {
  return (
    <footer className="shrink-0 border-t border-line bg-white">
      <Container
        size="wide"
        className="flex h-11 items-center justify-between gap-4 text-xs text-subtle"
      >
        <p>
          © {new Date().getFullYear()} {BRAND.name} · prices in JMD
        </p>
        <Link to="/my/listings/new" className="lowercase hover:text-ink">
          List an item
        </Link>
      </Container>
    </footer>
  );
}
