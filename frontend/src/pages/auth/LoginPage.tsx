import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { loginSchema } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { AuthCard } from '@/features/auth/AuthCard';
import { GoogleButton } from '@/features/auth/GoogleButton';
import { useLogin } from '@/features/auth/hooks';
import { applyServerErrors, safeRedirect, withNext } from '@/lib/forms';

export function LoginPage() {
  const login = useLogin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    login.mutate(values, {
      // Staff land on their overview unless they were sent here from a specific page.
      onSuccess: ({ user }) =>
        navigate(
          user.role === 'admin' && !params.get('next')
            ? '/admin'
            : safeRedirect(params.get('next')),
          { replace: true },
        ),
      onError: (error) => setFormError(applyServerErrors(error, setError, ['email', 'password'])),
    });
  });

  return (
    <AuthCard
      title="Sign in"
      subtitle="Welcome back."
      footer={
        <>
          New here?{' '}
          <Link
            to={withNext('/register', params.get('next'))}
            className="font-semibold text-brand-strong"
          >
            Create an account
          </Link>
        </>
      }
    >
      <div className="mb-4">
        <GoogleButton />
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {params.get('deleted') === '1' && (
          <Alert tone="success">Your account and personal data have been deleted.</Alert>
        )}
        {params.get('reset') === '1' && (
          <Alert tone="success">Your password was reset. Sign in with your new password.</Alert>
        )}
        {formError && <Alert tone="error">{formError}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="text-right text-sm">
          <Link to="/forgot-password" className="font-medium text-brand-strong">
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={login.isPending}>
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
