import { useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ButtonLink } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { AuthCard } from '@/features/auth/AuthCard';
import { api } from '@/lib/api';
import { useTokenFromUrl } from '@/lib/useTokenFromUrl';

/**
 * The "Yes, keep them up" button in the "Still have your items?" email: one click, no sign-in.
 * The owner's listings stay fresh (no "May no longer be available" tag).
 */
export function KeepListingsUpPage() {
  const token = useTokenFromUrl();
  const keep = useMutation({
    mutationFn: (value: string) => api.post<void>('/auth/keep-listings-up', { token: value }),
  });
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single-use: don't send twice when React StrictMode runs effects twice.
    if (token && !started.current) {
      started.current = true;
      keep.mutate(token);
    }
  }, [token, keep]);

  if (keep.isSuccess) {
    return (
      <AuthCard title="Thanks, you're all set">
        <p className="text-subtle">
          Your listings stay up and look fresh to renters. If something isn't for rent any more, you
          can pause or remove it.
        </p>
        <ButtonLink to="/my/listings" size="lg" className="mt-6 w-full">
          See your listings
        </ButtonLink>
      </AuthCard>
    );
  }

  if (!token || keep.isError) {
    return (
      <AuthCard title="Link not valid">
        <p className="text-subtle">
          {keep.error?.message ?? 'This link is incomplete.'} Signing in also keeps your listings
          fresh.
        </p>
        <ButtonLink to="/my/listings" size="lg" className="mt-6 w-full">
          Sign in to your listings
        </ButtonLink>
      </AuthCard>
    );
  }

  return <PageSpinner />;
}
