import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { AuthCard } from '@/features/auth/AuthCard';
import { useCurrentUser, useVerifyEmail } from '@/features/auth/hooks';
import { useTokenFromUrl } from '@/lib/useTokenFromUrl';

export function VerifyEmailPage() {
  const token = useTokenFromUrl();
  const verify = useVerifyEmail();
  const { data: user } = useCurrentUser();
  const started = useRef(false);

  useEffect(() => {
    // Guard against React StrictMode running the effect twice: tokens are single-use.
    if (token && !started.current) {
      started.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  if (verify.isSuccess) {
    return (
      <AuthCard title="Email confirmed">
        <p className="text-subtle">Thanks! Your email address is confirmed.</p>
        <ButtonLink to={user ? '/account' : '/login'} size="lg" className="mt-6 w-full">
          {user ? 'Go to your account' : 'Sign in'}
        </ButtonLink>
      </AuthCard>
    );
  }

  if (!token || verify.isError) {
    return (
      <AuthCard title="Link not valid">
        <p className="text-subtle">
          {verify.error?.message ?? 'This confirmation link is incomplete.'} You can request a new
          link from your account page.
        </p>
        <Link to="/account" className="mt-6 inline-block font-semibold text-brand-strong">
          Go to your account
        </Link>
      </AuthCard>
    );
  }

  return <PageSpinner />;
}
