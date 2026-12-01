import { Button } from '@/components/ui/Button';
import { useCurrentUser, useResendVerification } from './hooks';

export function VerifyEmailNote({ action }: { action: string }) {
  const { data: user } = useCurrentUser();
  const resend = useResendVerification();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-linear-to-br from-gold-100 via-gold-100/70 to-white px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_1px_3px_rgba(92,67,0,0.12)]">
      <div className="min-w-0 flex-1">
        <p className="text-[0.6875rem] font-bold uppercase tracking-wide text-gold-800">
          One step left
        </p>
        <p className="mt-0.5 font-semibold text-ink">Verify your email to {action}</p>
        {user && (
          <p className="mt-0.5 text-sm text-ink/70 [overflow-wrap:anywhere]">
            Tap the link we sent to <span className="font-medium text-ink">{user.email}</span>.
          </p>
        )}
      </div>
      <Button
        size="sm"
        onClick={() => resend.mutate()}
        loading={resend.isPending}
        disabled={resend.isSuccess}
        className="min-w-[7.5rem] shrink-0"
      >
        {resend.isSuccess ? 'Link sent' : 'Resend link'}
      </Button>
    </div>
  );
}
