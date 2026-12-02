import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router';
import { PASSWORD_MIN_LENGTH, passwordSchema } from '@rentsource/shared';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { AuthCard } from '@/features/auth/AuthCard';
import { useResetPassword } from '@/features/auth/hooks';
import { applyServerErrors } from '@/lib/forms';
import { useTokenFromUrl } from '@/lib/useTokenFromUrl';

const formSchema = z.object({ password: passwordSchema });

export function ResetPasswordPage() {
  const token = useTokenFromUrl();
  const reset = useResetPassword();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(formSchema) });

  if (!token) {
    return (
      <AuthCard title="Link not valid">
        <p className="text-subtle">This reset link is incomplete. Please request a new one.</p>
        <Link to="/forgot-password" className="mt-6 inline-block font-semibold text-brand-strong">
          Request a new link
        </Link>
      </AuthCard>
    );
  }

  const onSubmit = handleSubmit(({ password }) => {
    setFormError(null);
    reset.mutate(
      { token, password },
      {
        onSuccess: () => navigate('/login?reset=1', { replace: true }),
        onError: (error) => setFormError(applyServerErrors(error, setError, ['password'])),
      },
    );
  });

  return (
    <AuthCard
      title="Choose a new password"
      subtitle="You'll be signed out of all devices after the reset."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && (
          <Alert tone="error">
            {formError}{' '}
            <Link to="/forgot-password" className="font-semibold underline">
              Request a new link
            </Link>
          </Alert>
        )}
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" className="w-full" loading={reset.isPending}>
          Reset password
        </Button>
      </form>
    </AuthCard>
  );
}
