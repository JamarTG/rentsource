import { MailIcon } from '@/components/ui/icons';
import { useResendVerification } from './hooks';

export function ConfirmEmailNote({ action }: { action: string }) {
  const resend = useResendVerification();
  return (
    <p className="flex items-center gap-2 text-sm">
      <MailIcon className="size-4 shrink-0 text-brand-600" />
      <span>
        Confirm your email to {action}.{' '}
        {resend.isSuccess ? (
          <span className="text-subtle">Sent.</span>
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            className="font-semibold underline underline-offset-2"
          >
            Resend link
          </button>
        )}
      </span>
    </p>
  );
}
