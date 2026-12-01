import { MailIcon } from '@/components/ui/icons';
import { useCurrentUser, useResendVerification } from './hooks';

export function ConfirmEmailNote({ action }: { action: string }) {
  const { data: user } = useCurrentUser();
  const resend = useResendVerification();
  if (!user) return null;

  return (
    <div className="flex gap-3 rounded-xl bg-white px-4 py-3 text-sm">
      <MailIcon className="mt-0.5 size-5 shrink-0 text-brand-600" />
      <p>
        <span className="font-semibold">One quick step:</span> confirm your email to {action}. We
        sent a link to <span className="font-medium [overflow-wrap:anywhere]">{user.email}</span>.{' '}
        {resend.isSuccess ? (
          <span className="text-subtle">New link sent.</span>
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            className="font-semibold text-brand-700 underline underline-offset-2"
          >
            {resend.isPending ? 'Sending…' : 'Send it again'}
          </button>
        )}
      </p>
    </div>
  );
}
