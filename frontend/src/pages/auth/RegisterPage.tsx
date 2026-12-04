import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { BRAND, PASSWORD_MIN_LENGTH, registerSchema } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/fields';
import { FieldError } from '@/components/ui/FieldError';
import { TextField } from '@/components/ui/TextField';
import { AuthCard } from '@/features/auth/AuthCard';
import { GoogleButton } from '@/features/auth/GoogleButton';
import { useAuthConfig } from '@/features/auth/hooks';
import { useRegister } from '@/features/auth/hooks';
import { applyServerErrors, safeRedirect, withNext } from '@/lib/forms';

export function RegisterPage() {
  const googleOn = Boolean(useAuthConfig().data?.googleClientId);
  const registerUser = useRegister();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    registerUser.mutate(values, {
      // New accounts see the welcome screen, unless they came here from a page (e.g. a listing).
      onSuccess: () => navigate(safeRedirect(params.get('next'), '/welcome'), { replace: true }),
      onError: (error) =>
        setFormError(
          applyServerErrors(error, setError, ['fullName', 'email', 'password', 'acceptTerms']),
        ),
    });
  });

  return (
    <AuthCard
      title="Create your account"
      subtitle={`One account lets you rent items and list your own on ${BRAND.name}.`}
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={withNext('/login', params.get('next'))}
            className="font-semibold text-brand-strong"
          >
            Sign in
          </Link>
        </>
      }
    >
      {googleOn && (
        <div className="mb-4">
          <p className="mb-3 text-center text-xs text-subtle">
            By continuing with Google you agree to the{' '}
            <Link to="/terms" target="_blank" className="underline">
              terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy" target="_blank" className="underline">
              privacy policy
            </Link>
            .
          </p>
          <GoogleButton text="signup_with" />
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        <TextField
          label="Full name"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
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
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters. A short phrase is easy to remember.`}
          error={errors.password?.message}
          {...register('password')}
        />
        <div>
          <Checkbox
            label={
              <>
                I agree to the{' '}
                <Link to="/terms" target="_blank" className="underline">
                  terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" target="_blank" className="underline">
                  privacy policy
                </Link>
              </>
            }
            aria-invalid={Boolean(errors.acceptTerms)}
            {...register('acceptTerms')}
          />
          {errors.acceptTerms?.message && (
            <FieldError className="mt-1.5">{errors.acceptTerms.message}</FieldError>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={registerUser.isPending}>
          Create account
        </Button>
        <p className="text-xs text-subtle">We'll send you an email to confirm your address.</p>
      </form>
    </AuthCard>
  );
}
