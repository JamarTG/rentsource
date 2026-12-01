import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  addDays,
  enquiryInputSchema,
  ENQUIRY_MAX_DAYS_AHEAD,
  formatDayRange,
  jamaicaToday,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextAreaField } from '@/components/ui/fields';
import { TextField } from '@/components/ui/TextField';
import { useCurrentUser } from '@/features/auth/hooks';
import { applyServerErrors } from '@/lib/forms';
import { useSendEnquiry } from './hooks';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { messageKeys } from '@/features/messages/hooks';

interface EnquiryFormProps {
  slug: string;
  title: string;
}

/**
 * "Request to rent": a date and a message. Shown to signed-in users who don't own
 * the listing. Name and email come from their account and are shared with the owner.
 */
export function EnquiryForm({ slug, title }: EnquiryFormProps) {
  const { data: user } = useCurrentUser();
  const send = useSendEnquiry(slug);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const today = jamaicaToday();

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(enquiryInputSchema),
    defaultValues: {
      startDate: '',
      message: `Hi, I'd like to rent your ${title}. Is it available?`,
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
        The owner has your request for {formatDayRange(startDate, endDate || null)}. Opening your
        chat…
      </Alert>
    );
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    send.mutate(values, {
      onSuccess: async () => {
        const { id } = await api.get<{ id: number | null }>(
          `/listings/${encodeURIComponent(slug)}/conversation`,
        );
        void queryClient.invalidateQueries({ queryKey: messageKeys.all });
        if (id) navigate(`/messages/${id}`);
      },
      onError: (error) =>
        setFormError(applyServerErrors(error, setError, ['startDate', 'message'])),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="error">{formError}</Alert>}

      <TextField
        label="When do you need it?"
        type="date"
        min={today}
        max={addDays(today, ENQUIRY_MAX_DAYS_AHEAD)}
        error={errors.startDate?.message}
        {...register('startDate')}
      />

      <TextAreaField
        label="Message"
        rows={4}
        error={errors.message?.message}
        {...register('message')}
      />

      <Button type="submit" size="lg" className="w-full" loading={send.isPending}>
        Send request
      </Button>
      <p className="text-xs text-subtle">
        The owner sees your name, email and phone number so they can reply.
      </p>
    </form>
  );
}
