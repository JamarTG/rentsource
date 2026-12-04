import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { MailIcon } from '@/components/ui/icons';
import { currentUserKey, useCurrentUser, useResendVerification } from './hooks';

/**
 * A strip under the header on every page until the account's email is confirmed. Until then
 * the site won't let them list, message, request or reply, so it must be impossible to miss.
 * It re-checks when the tab regains focus, so it disappears as soon as they've clicked the link
 * in another tab.
 */
export function ConfirmEmailBanner() {
  const { data: user } = useCurrentUser();
  const resend = useResendVerification();
  const queryClient = useQueryClient();
  const show = Boolean(user && !user.emailVerified && user.role !== 'admin');

  useEffect(() => {
    if (!show) return;
    const recheck = () => void queryClient.invalidateQueries({ queryKey: currentUserKey });
    window.addEventListener('focus', recheck);
    return () => window.removeEventListener('focus', recheck);
  }, [show, queryClient]);

  if (!show || !user) return null;

  return (
    <div role="status" className="border-b border-gold-300 bg-gold-100 text-gold-800">
      <Container
        size="wide"
        className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-start gap-3">
          <MailIcon className="mt-0.5 size-5 shrink-0" />
          <p className="min-w-0 text-sm">
            <strong className="font-semibold">
              Confirm your email to start listing and messaging.
            </strong>{' '}
            We sent a link to <span className="break-all font-semibold">{user.email}</span>. Check
            your spam folder too.
          </p>
        </div>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => resend.mutate()}
          loading={resend.isPending}
          disabled={resend.isSuccess}
          className="shrink-0 self-start sm:self-auto"
        >
          {resend.isSuccess ? 'Sent. Check your inbox' : 'Resend email'}
        </Button>
      </Container>
    </div>
  );
}
