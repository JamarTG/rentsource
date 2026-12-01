import { BRAND } from '@rentsource/shared';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';

export function Footer() {
  return (
    <footer className="shrink-0 border-t border-line bg-white">
      <Container
        size="wide"
        className="flex h-12 items-center justify-between gap-4 text-xs text-subtle"
      >
        <p className="whitespace-nowrap">
          © {new Date().getFullYear()} {BRAND.name}
          <span className="hidden sm:inline"> · prices in JMD</span>
        </p>
        <div className="flex min-w-0 items-center gap-3">
          <p className="hidden truncate text-base text-ink/75 md:block">
            Got something sitting idle? Earn from it.
          </p>
          <ButtonLink to="/my/listings/new" size="xs">
            List it
          </ButtonLink>
        </div>
      </Container>
    </footer>
  );
}
