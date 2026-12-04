import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  deleteAccountSchema,
  LEGAL,
  PASSWORD_MIN_LENGTH,
  updateProfileSchema,
  type CurrentUser,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import {
  useChangePassword,
  useCurrentUser,
  useDeleteAccount,
  useForgotPassword,
  useUpdateProfile,
} from '@/features/auth/hooks';
import { ContactSettingsCard } from '@/features/my-listings/ContactSettingsForm';
import { applyServerErrors } from '@/lib/forms';
import { Link, useNavigate } from 'react-router';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PhoneField } from '@/components/ui/SpecialFields';
import { VerificationCard } from '@/features/verification/VerificationCard';

export function AccountPage() {
  const { data: user } = useCurrentUser();
  if (!user) return null; // RequireAuth guarantees a user; this narrows the type.

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader title="Your account" description={user.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm user={user} />
        <PasswordForm />
        {user.role !== 'admin' && <ContactSettingsCard className="lg:col-span-2" />}
        {user.role !== 'admin' && <VerificationCard className="lg:col-span-2" />}
        {user.role !== 'admin' && <YourDataCard />}
      </div>
    </Container>
  );
}

function ProfileForm({ user }: { user: CurrentUser }) {
  const update = useUpdateProfile();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { fullName: user.fullName, phone: user.phone ?? '' },
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    update.mutate(
      { fullName: values.fullName, phone: values.phone ?? '' },
      {
        onSuccess: ({ user: updated }) =>
          reset({ fullName: updated.fullName, phone: updated.phone ?? '' }),
        onError: (error) => setFormError(applyServerErrors(error, setError, ['fullName', 'phone'])),
      },
    );
  });

  return (
    <Card>
      <h2 className="text-lg font-semibold">Profile</h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        {update.isSuccess && !isDirty && <Alert tone="success">Profile saved.</Alert>}
        <TextField
          label="Full name"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <PhoneField
          label="Phone (optional)"
          hint="Only used to contact you about your account. It's never shown publicly unless you choose to."
          error={errors.phone?.message}
          {...register('phone')}
        />
        <Button type="submit" loading={update.isPending} disabled={!isDirty}>
          Save profile
        </Button>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { data: user } = useCurrentUser();
  if (user && !user.hasPassword) return <SetPasswordCard email={user.email} />;
  return <ChangePasswordForm />;
}

/** Accounts made with Google: set a password through the reset email (proves it's them). */
function SetPasswordCard({ email }: { email: string }) {
  const send = useForgotPassword();
  return (
    <Card>
      <h2 className="text-lg font-semibold">Password</h2>
      <p className="mt-1 text-sm text-subtle">
        You sign in with Google. Want a password too? We'll email you a link to set one.
      </p>
      {send.isSuccess ? (
        <Alert tone="success" className="mt-4">
          Check your inbox for the link.
        </Alert>
      ) : (
        <Button
          variant="secondary"
          className="mt-4"
          loading={send.isPending}
          onClick={() => send.mutate({ email })}
        >
          Email me a link
        </Button>
      )}
      {send.error && (
        <Alert tone="error" className="mt-3">
          {send.error.message}
        </Alert>
      )}
    </Card>
  );
}

function ChangePasswordForm() {
  const change = useChangePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    change.mutate(values, {
      onSuccess: () => reset({ currentPassword: '', newPassword: '' }),
      onError: (error) =>
        setFormError(applyServerErrors(error, setError, ['currentPassword', 'newPassword'])),
    });
  });

  return (
    <Card>
      <h2 className="text-lg font-semibold">Change password</h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        {change.isSuccess && (
          <Alert tone="success">Password changed. Other devices have been signed out.</Alert>
        )}
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Button type="submit" loading={change.isPending}>
          Change password
        </Button>
      </form>
    </Card>
  );
}

/** Data rights: delete the account (password, or DELETE for Google-only accounts). */
function YourDataCard() {
  const { data: user } = useCurrentUser();
  // Accounts made with Google have no password to confirm with, so they type DELETE.
  const usesPassword = user?.hasPassword !== false;
  const remove = useDeleteAccount();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(deleteAccountSchema) });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    if (usesPassword && !values.password) {
      setError('password', { message: 'Enter your password' });
      return;
    }
    remove.mutate(values, {
      onSuccess: () => navigate('/login?deleted=1', { replace: true }),
      onError: (error) => setFormError(applyServerErrors(error, setError, ['password', 'confirm'])),
    });
  });

  const cancel = () => {
    setConfirming(false);
    setFormError(null);
    reset({ password: '', confirm: '' });
  };

  return (
    <Card className="lg:col-span-2">
      <h2 className="text-lg font-semibold">Your data</h2>
      <p className="mt-1 text-sm text-subtle">
        See what we keep and why in our{' '}
        <Link to="/privacy" className="underline">
          privacy policy
        </Link>
        .
      </p>

      <div className="mt-4 border-t border-line pt-4">
        {!confirming ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">Delete your account</p>
              <p className="text-sm text-subtle">
                Removes your profile, listings, saved items and messages. This can't be undone.
              </p>
            </div>
            <Button variant="danger" onClick={() => setConfirming(true)}>
              Delete account
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
            <p className="font-medium">Delete your account?</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-subtle">
              <li>Your listings, photos, saved items, searches and wanted posts are deleted.</li>
              <li>Your messages are removed from other people's chats.</li>
              <li>
                Payment records are kept for {LEGAL.paymentRecordYears} years, as the law requires,
                without your name.
              </li>
            </ul>
            {formError && <Alert tone="error">{formError}</Alert>}
            {usesPassword ? (
              <TextField
                label="Enter your password to confirm"
                type="password"
                autoComplete="current-password"
                autoFocus
                error={errors.password?.message}
                {...register('password')}
              />
            ) : (
              <TextField
                label="Type DELETE to confirm"
                autoComplete="off"
                autoFocus
                error={errors.confirm?.message}
                {...register('confirm')}
              />
            )}
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={remove.isPending}>
                Delete my account
              </Button>
              <Button variant="ghost" onClick={cancel}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
