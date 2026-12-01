import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  PASSWORD_MIN_LENGTH,
  updateProfileSchema,
  type CurrentUser,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { useChangePassword, useCurrentUser, useUpdateProfile } from '@/features/auth/hooks';
import { ContactSettingsCard } from '@/features/my-listings/ContactSettingsForm';
import { applyServerErrors } from '@/lib/forms';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PhoneField } from '@/components/ui/SpecialFields';

export function AccountPage() {
  const { data: user } = useCurrentUser();
  if (!user) return null; // RequireAuth guarantees a user; this narrows the type.

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader title="Your account" description={user.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm user={user} />
        <PasswordForm />
        <ContactSettingsCard className="lg:col-span-2" />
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
