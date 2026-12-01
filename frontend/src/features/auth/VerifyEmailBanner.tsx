import { Container } from '@/components/ui/Container';
import { WarningIcon } from '@/components/ui/icons';
import { useCurrentUser, useResendVerification } from './hooks';

/** Slim notice under the header for signed-in users who haven't confirmed their email yet. */
export function VerifyEmailBanner() {
  const { data: user } = useCurrentUser();
  const resend = useResendVerification();

  if (!user || user.emailVerified) return null;

  return (
    <div className="border-b border-line bg-surface text-sm" role="status">
      <Container size="wide" className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
        <WarningIcon className="size-5 shrink-0 text-accent-600" />
        <span>
          Confirm your email (<strong>{user.email}</strong>) to list items and send enquiries.
        </span>
        {resend.isSuccess ? (
          <span className="font-semibold">New link sent. Check your inbox.</span>
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            className="font-semibold underline underline-offset-2 disabled:opacity-60"
          >
            {resend.isPending ? 'Sending…' : 'Resend link'}
          </button>
        )}
        {resend.isError && <span className="text-danger">{resend.error.message}</span>}
      </Container>
    </div>
  );
}
