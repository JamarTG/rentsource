import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  formatDate,
  formatJMD,
  verificationApplicationSchema,
  type VerificationOffer,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CheckCircleIcon } from '@/components/ui/icons';
import { PhoneField } from '@/components/ui/SpecialFields';
import { TextField } from '@/components/ui/TextField';
import { applyServerErrors } from '@/lib/forms';
import { useApplyForVerification, useMyVerification } from './hooks';

const RENEW_WINDOW_MS = 30 * 86_400_000;

const period = (days: number) =>
  days % 365 === 0 ? `${days / 365} year${days === 365 ? '' : 's'}` : `${days} days`;

/**
 * Account page: get a "Verified business" badge. Staff call to confirm the details and
 * arrange payment, then approve. Hidden until an admin sets a price.
 */
export function VerificationCard({ className = '' }: { className?: string }) {
  const { data } = useMyVerification();
  const [applying, setApplying] = useState(false);
  if (!data) return null;
  const { verification: v, offer } = data;
  if (!offer && !v) return null;

  const canRenew =
    v?.active &&
    v.verifiedUntil &&
    new Date(v.verifiedUntil).getTime() - Date.now() < RENEW_WINDOW_MS;
  const canApply =
    Boolean(offer) && (!v || v.status === 'rejected' || v.status === 'revoked' || canRenew);

  return (
    <Card className={className}>
      <h2 className="text-lg font-semibold">Business verification</h2>

      {v?.active && (
        <p className="mt-2 flex items-center gap-1.5 font-semibold text-brand-strong">
          <CheckCircleIcon className="size-5 shrink-0" />
          {v.businessName} is a verified business
        </p>
      )}
      {v?.active && v.verifiedUntil && (
        <p className="mt-1 text-sm text-subtle">
          Your listings show the badge until {formatDate(v.verifiedUntil)}.
        </p>
      )}

      {v?.status === 'pending' && (
        <p className="mt-2 text-sm text-subtle">
          <strong className="font-semibold text-ink">Request sent</strong> for {v.businessName}.
          We'll call you to confirm your details and arrange payment. Your badge goes live as soon
          as that's done.
        </p>
      )}

      {(v?.status === 'rejected' || v?.status === 'revoked') && !applying && (
        <Alert
          tone="warning"
          className="mt-3"
          title={
            v.status === 'revoked' ? 'Verification removed' : "We couldn't verify your business"
          }
        >
          {v.decisionReason}
        </Alert>
      )}

      {!v && !applying && offer && (
        <p className="mt-2 text-sm text-subtle">
          Rental businesses get a "✓ Verified business" badge on every listing, so renters know
          they're dealing with a real company. We check your registration by phone first.
        </p>
      )}

      {canApply && !applying && offer && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant={v?.active ? 'secondary' : 'primary'} onClick={() => setApplying(true)}>
            {v?.active ? 'Renew' : v ? 'Apply again' : 'Get verified'}
          </Button>
          <p className="text-sm text-subtle">
            {formatJMD(offer.priceCents)} for {period(offer.durationDays)}
          </p>
        </div>
      )}

      {applying && offer && <ApplyForm offer={offer} onDone={() => setApplying(false)} />}
    </Card>
  );
}

function ApplyForm({ offer, onDone }: { offer: VerificationOffer; onDone: () => void }) {
  const apply = useApplyForVerification();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(verificationApplicationSchema) });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    apply.mutate(values, {
      onSuccess: onDone,
      onError: (error) =>
        setFormError(
          applyServerErrors(error, setError, [
            'businessName',
            'registrationNumber',
            'phone',
            'address',
            'website',
          ]),
        ),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 max-w-xl space-y-4">
      {formError && <Alert tone="error">{formError}</Alert>}
      <TextField
        label="Business name"
        autoComplete="organization"
        error={errors.businessName?.message}
        {...register('businessName')}
      />
      <TextField
        label="Business registration number or TRN"
        hint="From the Companies Office of Jamaica or Tax Administration Jamaica."
        error={errors.registrationNumber?.message}
        {...register('registrationNumber')}
      />
      <PhoneField
        label="Business phone"
        hint="We'll call this number to confirm."
        error={errors.phone?.message}
        {...register('phone')}
      />
      <TextField
        label="Business address"
        autoComplete="street-address"
        error={errors.address?.message}
        {...register('address')}
      />
      <TextField
        label="Website or social page (optional)"
        type="url"
        placeholder="https://"
        error={errors.website?.message}
        {...register('website')}
      />
      <p className="text-sm text-subtle">
        {formatJMD(offer.priceCents)} for {period(offer.durationDays)}. You only pay once we've
        confirmed your details.
      </p>
      <div className="flex gap-2">
        <Button type="submit" loading={apply.isPending}>
          Send request
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
