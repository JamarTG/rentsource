import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contactSettingsSchema, type ContactSettings } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/fields';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { applyServerErrors } from '@/lib/forms';
import { useContactSettings, useSaveContactSettings } from './hooks';
import { FieldError } from '@/components/ui/FieldError';

/** How renters can reach this owner. Only shown to signed-in users on listing pages. */
export function ContactSettingsCard() {
  const { data, isPending } = useContactSettings();
  return (
    <Card>
      <h2 className="text-lg font-semibold">How renters contact you</h2>
      <p className="mt-1 text-sm text-subtle">
        Shown on your listings to signed-in users only. Choose what you're comfortable sharing.
      </p>
      {isPending || !data ? (
        <Spinner className="mt-4 size-5 text-brand-600" />
      ) : (
        <ContactSettingsForm settings={data} />
      )}
    </Card>
  );
}

function ContactSettingsForm({ settings }: { settings: ContactSettings }) {
  const save = useSaveContactSettings();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(contactSettingsSchema),
    defaultValues: {
      showEmail: settings.showEmail,
      phoneNumber: settings.phoneNumber ?? '',
      showPhone: settings.showPhone,
      whatsappNumber: settings.whatsappNumber ?? '',
      showWhatsapp: settings.showWhatsapp,
    },
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    save.mutate(values, {
      onSuccess: ({ contact }) =>
        reset({
          ...contact,
          phoneNumber: contact.phoneNumber ?? '',
          whatsappNumber: contact.whatsappNumber ?? '',
        }),
      onError: (error) =>
        setFormError(
          applyServerErrors(error, setError, ['showEmail', 'phoneNumber', 'whatsappNumber']),
        ),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 space-y-5">
      {formError && <Alert tone="error">{formError}</Alert>}
      {save.isSuccess && !isDirty && <Alert tone="success">Contact preferences saved.</Alert>}

      <Checkbox
        label="Show my account email"
        description="Renters can email you directly. Your email address is visible to them."
        {...register('showEmail')}
      />
      {errors.showEmail && (
        <FieldError className="-mt-3">{errors.showEmail.message ?? ''}</FieldError>
      )}

      <div className="space-y-3">
        <Checkbox
          label="Show a WhatsApp button"
          description="Opens a chat with you. Anyone who opens it can see this phone number."
          {...register('showWhatsapp')}
        />
        {watch('showWhatsapp') && (
          <TextField
            label="WhatsApp number"
            type="tel"
            placeholder="876-555-1234"
            error={errors.whatsappNumber?.message}
            {...register('whatsappNumber')}
          />
        )}
      </div>

      <div className="space-y-3">
        <Checkbox
          label="Show a phone number to call"
          description="Displayed in full to signed-in users."
          {...register('showPhone')}
        />
        {watch('showPhone') && (
          <TextField
            label="Phone number"
            type="tel"
            placeholder="876-555-1234"
            error={errors.phoneNumber?.message}
            {...register('phoneNumber')}
          />
        )}
      </div>

      <Button type="submit" loading={save.isPending} disabled={!isDirty}>
        Save contact preferences
      </Button>
    </form>
  );
}
