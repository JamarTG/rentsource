import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { formatDate, LEGAL } from '@rentsource/shared';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';

/** Shared layout for the terms and privacy pages: a narrow column that's easy to read. */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader
        title={title}
        description={`Last updated ${formatDate(`${LEGAL.updated}T12:00:00`)}`}
      />
      <div className="max-w-prose space-y-8 leading-relaxed">
        <p className="text-lg">{intro}</p>
        {children}
        <p className="border-t border-line pt-6 text-sm text-subtle">
          Questions? Email{' '}
          <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-ink underline">
            {LEGAL.contactEmail}
          </a>
          . See also our{' '}
          <Link to="/terms" className="underline">
            terms
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="underline">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </Container>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;
}
