import type { ReactNode } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { PageSpinner } from '@/components/ui/Spinner';
import { safeRedirect } from '@/lib/forms';
import { useCurrentUser } from './hooks';

/** Renders children only for signed-in users; otherwise sends them to log in and back. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useCurrentUser();
  const location = useLocation();

  if (isPending) return <PageSpinner />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return children;
}

/** For login/register pages: signed-in users are sent on to where they were going. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useCurrentUser();
  const [params] = useSearchParams();

  if (isPending) return <PageSpinner />;
  if (user) return <Navigate to={safeRedirect(params.get('next'))} replace />;
  return children;
}

/** Admin-only pages. The API enforces this too; this just avoids showing a broken page. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useCurrentUser();
  if (isPending) return <PageSpinner />;
  if (!user) return <RequireAuth>{children}</RequireAuth>;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}
