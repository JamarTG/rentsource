import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contactSettingsSchema, type ContactSettings } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/fields';
import { Spinner } from '@/components/ui/Spinner';
import { applyServerErrors } from '@/lib/forms';
import { useContactSettings, useSaveContactSettings } from './hooks';
import { FieldError } from '@/components/ui/FieldError';
import { PhoneField } from '@/components/ui/SpecialFields';

export function ContactSettingsCard({ className = '' }: { className?: string }) {
  const { data, isPending } = useContactSettings();
  return (
    <Card className={className}>
      <h2 className="text-lg font-semibold">How renters contact you</h2>
      <p className="mt-1 text-sm text-subtle">
        Shown on your listings to signed-in users only. Choose what you're comfortable sharing.
      </p>
      {isPending || !data ? (
        <Spinner className="mt-4 size-5 text-brand-strong" />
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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-3">
          <Checkbox
            label="Show my account email"
            description="Renters can email you directly. Your email address is visible to them."
            {...register('showEmail')}
          />
          {errors.showEmail && <FieldError>{errors.showEmail.message ?? ''}</FieldError>}
        </div>

        <div className="flex flex-col gap-3">
          <Checkbox
            label="Show a WhatsApp button"
            description="Opens a WhatsApp chat with you."
            {...register('showWhatsapp')}
          />
          <PhoneField
            label="WhatsApp number"
            readOnly={!watch('showWhatsapp')}
            aria-disabled={!watch('showWhatsapp')}
            tabIndex={watch('showWhatsapp') ? undefined : -1}
            className={`mt-auto ${watch('showWhatsapp') ? '' : 'opacity-50'}`}
            error={errors.whatsappNumber?.message}
            {...register('whatsappNumber')}
          />
        </div>

        <div className="flex flex-col gap-3">
          <Checkbox
            label="Show a phone number to call"
            description="Displayed in full to signed-in users."
            {...register('showPhone')}
          />
          <PhoneField
            label="Phone number"
            readOnly={!watch('showPhone')}
            aria-disabled={!watch('showPhone')}
            tabIndex={watch('showPhone') ? undefined : -1}
            className={`mt-auto ${watch('showPhone') ? '' : 'opacity-50'}`}
            error={errors.phoneNumber?.message}
            {...register('phoneNumber')}
          />
        </div>
      </div>

      <Button type="submit" loading={save.isPending} disabled={!isDirty}>
        Save contact preferences
      </Button>
    </form>
  );
}
