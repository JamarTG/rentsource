import { Button } from '@/components/ui/Button';
import { useResendVerification } from './hooks';

export function VerifyEmailNote({ action }: { action: string }) {
  const resend = useResendVerification();
  return (
    <p className="flex items-center gap-3 text-sm">
      <span className="min-w-0 flex-1">Confirm your email to {action}.</span>
      <Button
        variant="secondary"
        size="xs"
        onClick={() => resend.mutate()}
        loading={resend.isPending}
        disabled={resend.isSuccess}
        className="min-w-[6.5rem] shrink-0"
      >
        {resend.isSuccess ? 'Sent' : 'Resend email'}
      </Button>
    </p>
  );
}
