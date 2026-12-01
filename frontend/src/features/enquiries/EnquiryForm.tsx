import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import {
  addDays,
  enquiryInputSchema,
  ENQUIRY_MAX_DAYS_AHEAD,
  FULFILMENT_LABELS,
  formatDayRange,
  jamaicaToday,
  type Fulfilment,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FieldError } from '@/components/ui/FieldError';
import { TextAreaField } from '@/components/ui/fields';
import { TextField } from '@/components/ui/TextField';
import { useCurrentUser } from '@/features/auth/hooks';
import { applyServerErrors } from '@/lib/forms';
import { useSendEnquiry } from './hooks';

interface EnquiryFormProps {
  slug: string;
  title: string;
  pickupAvailable: boolean;
  deliveryAvailable: boolean;
}

/** Handover choices the owner actually offers. */
function fulfilmentOptions(pickup: boolean, delivery: boolean): Fulfilment[] {
  if (pickup && delivery) return ['pickup', 'delivery', 'either'];
  return pickup ? ['pickup'] : ['delivery'];
}

/**
 * "Request to rent": dates, handover and a message. Shown to signed-in users who don't own
 * the listing. Name and email come from their account and are shared with the owner.
 */
export function EnquiryForm({ slug, title, pickupAvailable, deliveryAvailable }: EnquiryFormProps) {
  const { data: user } = useCurrentUser();
  const send = useSendEnquiry(slug);
  const [formError, setFormError] = useState<string | null>(null);
  const options = fulfilmentOptions(pickupAvailable, deliveryAvailable);
  const today = jamaicaToday();

  const {
    register,
    handleSubmit,
    setError,
    watch,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(enquiryInputSchema),
    defaultValues: {
      startDate: '',
      endDate: '',
      fulfilment: options[0],
      message: `Hi, I'd like to rent your ${title}. Is it available on these dates?`,
      phone: user?.phone ?? '',
    },
  });

  if (!user) return null;

  if (!user.emailVerified) {
    return (
      <Alert tone="warning">
        Confirm your email address to send a rental request. Use the link at the top of the page to
        resend it.
      </Alert>
    );
  }

  if (send.isSuccess) {
    const { startDate, endDate } = getValues();
    return (
      <Alert tone="success" title="Request sent">
        The owner has your request for {formatDayRange(startDate, endDate || null)} and will contact
        you directly. We also emailed you a copy.{' '}
        <Link to="/my/enquiries/sent" className="font-semibold underline">
          View your requests
        </Link>
      </Alert>
    );
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    send.mutate(values, {
      onError: (error) =>
        setFormError(
          applyServerErrors(error, setError, [
            'startDate',
            'endDate',
            'fulfilment',
            'message',
            'phone',
          ]),
        ),
    });
  });

  const startDate = watch('startDate');

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="From"
          type="date"
          min={today}
          max={addDays(today, ENQUIRY_MAX_DAYS_AHEAD)}
          error={errors.startDate?.message}
          {...register('startDate')}
        />
        <TextField
          label="Until (optional)"
          type="date"
          min={startDate || today}
          error={errors.endDate?.message}
          {...register('endDate')}
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Handover</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <label
              key={option}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-ink/50 px-4 text-sm font-medium has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white"
            >
              <input type="radio" value={option} className="sr-only" {...register('fulfilment')} />
              {FULFILMENT_LABELS[option]}
            </label>
          ))}
        </div>
        {errors.fulfilment?.message && (
          <FieldError className="mt-1.5">{errors.fulfilment.message}</FieldError>
        )}
      </fieldset>

      <TextAreaField
        label="Message"
        rows={4}
        error={errors.message?.message}
        {...register('message')}
      />

      <TextField
        label="Phone (optional)"
        type="tel"
        autoComplete="tel"
        placeholder="876-555-1234"
        error={errors.phone?.message}
        {...register('phone')}
      />

      <Button type="submit" size="lg" className="w-full" loading={send.isPending}>
        Send request
      </Button>
      <p className="text-xs text-subtle">
        Your name, email ({user.email}) and phone number are shared with the owner so they can
        reply.
      </p>
    </form>
  );
}
