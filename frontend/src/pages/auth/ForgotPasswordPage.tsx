import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { forgotPasswordSchema } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { AuthCard } from '@/features/auth/AuthCard';
import { useForgotPassword } from '@/features/auth/hooks';
import { applyServerErrors } from '@/lib/forms';

export function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    forgot.mutate(values, {
      onError: (error) => setFormError(applyServerErrors(error, setError, ['email'])),
    });
  });

  if (forgot.isSuccess) {
    return (
      <AuthCard title="Check your email">
        <p className="text-subtle">
          If an account exists for <strong className="text-ink">{getValues('email')}</strong>, we've
          sent a link to reset your password. It expires in 1 hour.
        </p>
        <p className="mt-4 text-sm text-subtle">Don't see it? Check your spam folder.</p>
        <Link to="/login" className="mt-6 inline-block font-semibold text-brand-strong">
          Back to sign in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter the email you signed up with and we'll send you a reset link."
      footer={
        <Link to="/login" className="font-semibold text-brand-strong">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" size="lg" className="w-full" loading={forgot.isPending}>
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}
