import { Button } from '@/components/ui/Button';
import { MailIcon } from '@/components/ui/icons';
import { useResendVerification } from './hooks';

export function ConfirmEmailNote({ action }: { action: string }) {
  const resend = useResendVerification();
  return (
    <p className="flex items-center gap-2 text-sm">
      <MailIcon className="size-4 shrink-0 text-brand-600" />
      <span className="min-w-0 flex-1">Confirm your email to {action}</span>
      <Button
        variant="secondary"
        size="xs"
        onClick={() => resend.mutate()}
        loading={resend.isPending}
        disabled={resend.isSuccess}
        className="shrink-0"
      >
        {resend.isSuccess ? 'Sent' : 'Resend'}
      </Button>
    </p>
  );
}
