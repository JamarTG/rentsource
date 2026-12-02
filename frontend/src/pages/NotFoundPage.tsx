import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';

export function NotFoundPage() {
  return (
    <Container size="wide" className="py-20 text-center">
      <p className="text-sm font-semibold text-brand-strong">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">We couldn't find that page</h1>
      <p className="mt-2 text-subtle">The link may be broken, or the page may have been removed.</p>
      <ButtonLink to="/" className="mt-6">
        Go to the homepage
      </ButtonLink>
    </Container>
  );
}
