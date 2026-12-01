import type { ReactNode } from 'react';
import { Container } from '@/components/ui/Container';

/** Narrow, centred card used by all sign-in related pages. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Container className="py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-subtle">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-subtle">{footer}</div>}
      </div>
    </Container>
  );
}
