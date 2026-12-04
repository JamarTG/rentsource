import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Container } from '@/components/ui/Container';
import { pressable } from '@/components/ui/Button';
import { MailIcon } from '@/components/ui/icons';
import { currentUserKey, useCurrentUser, useResendVerification } from './hooks';

/**
 * A solid bar in the logo shield's green (#117e74) at the bottom of the sticky header, on every page, until the account's email
 * is confirmed. Until then the site won't let them list, message, request or reply, so it must
 * be impossible to miss. It re-checks when the tab regains focus, so it disappears as soon as
 * they've clicked the link in another tab.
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
    <div role="status" className="border-t border-[#0c615b] bg-[#117e74] text-white">
      <Container size="wide" className="flex items-center gap-3 py-2.5">
        <MailIcon className="hidden size-5 shrink-0 sm:block" />
        <p className="min-w-0 flex-1 text-sm leading-snug">
          <strong className="font-bold">Confirm your email</strong>
          <span className="hidden sm:inline">
            {' '}
            to start listing and messaging. We sent a link to{' '}
            <span className="break-all font-semibold">{user.email}</span>. Check spam too.
          </span>
          <span className="sm:hidden"> to list and message.</span>
        </p>
        <button
          type="button"
          onClick={() => resend.mutate()}
          disabled={resend.isPending || resend.isSuccess}
          className={`h-8 shrink-0 rounded-full bg-white px-4 text-sm font-semibold text-[#0c615b] hover:bg-[#e6f4f1] disabled:opacity-70 ${pressable}`}
        >
          {resend.isSuccess ? 'Sent' : resend.isPending ? 'Sending…' : 'Resend email'}
        </button>
      </Container>
    </div>
  );
}
