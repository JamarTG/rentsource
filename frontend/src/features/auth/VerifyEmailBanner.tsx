import { Container } from '@/components/ui/Container';
import { MailIcon } from '@/components/ui/icons';
import { useCurrentUser, useResendVerification } from './hooks';

/** Slim notice under the header for signed-in users who haven't confirmed their email yet. */
export function VerifyEmailBanner() {
  const { data: user } = useCurrentUser();
  const resend = useResendVerification();

  if (!user || user.emailVerified) return null;

  return (
    <div className="border-b border-line bg-surface text-sm" role="status">
      <Container size="wide" className="flex items-center gap-2 py-2">
        <MailIcon className="size-4 shrink-0 text-brand-600" />
        <span className="min-w-0 flex-1 truncate">
          Confirm your email<span className="hidden sm:inline"> ({user.email}) to list items and send enquiries</span>
        </span>
        {resend.isSuccess ? (
          <span className="shrink-0 text-subtle">Sent</span>
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            title={resend.isError ? resend.error.message : undefined}
            className="shrink-0 whitespace-nowrap font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-60"
          >
            {resend.isPending ? 'Sending…' : resend.isError ? 'Try again' : 'Resend'}
          </button>
        )}
      </Container>
    </div>
  );
}
