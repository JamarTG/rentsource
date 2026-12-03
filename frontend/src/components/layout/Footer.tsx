import { Link } from 'react-router';
import { BRAND, LEGAL } from '@rentsource/shared';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { useIsAdmin } from '@/features/auth/hooks';

export function Footer() {
  const isAdmin = useIsAdmin();
  return (
    <footer className="shrink-0 border-t border-line bg-white">
      <Container
        size="wide"
        className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 text-xs text-subtle"
      >
        <p className="whitespace-nowrap">
          © {new Date().getFullYear()} {BRAND.name}
          <span className="hidden sm:inline"> · prices in JMD</span>
          {' · '}
          <Link to="/terms" className="hover:underline">
            terms
          </Link>
          {' · '}
          <Link to="/privacy" className="hover:underline">
            privacy
          </Link>
          {' · '}
          <a href={`mailto:${LEGAL.supportEmail}`} className="hover:underline">
            contact us
          </a>
        </p>
        {!isAdmin && (
          <div className="flex min-w-0 items-center gap-3">
            <p className="hidden truncate text-base text-ink/75 md:block">
              Got something sitting idle? Earn from it.
            </p>
            <ButtonLink to="/my/listings/new" size="xs">
              List it
            </ButtonLink>
          </div>
        )}
      </Container>
    </footer>
  );
}
