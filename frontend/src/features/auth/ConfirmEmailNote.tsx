import { MailIcon } from '@/components/ui/icons';
import { useResendVerification } from './hooks';

export function ConfirmEmailNote({ action }: { action: string }) {
  const resend = useResendVerification();
  return (
    <p className="flex items-center gap-2 text-sm">
      <MailIcon className="size-4 shrink-0 text-brand-600" />
      <span className="min-w-0 flex-1">Confirm your email to {action}</span>
      {resend.isSuccess ? (
        <span className="shrink-0 text-subtle">Sent</span>
      ) : (
        <button
          type="button"
          onClick={() => resend.mutate()}
          disabled={resend.isPending}
          className="shrink-0 whitespace-nowrap font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-60"
        >
          Resend
        </button>
      )}
    </p>
  );
}
