import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AVAILABILITY_LABELS,
  AVAILABILITY_STATUSES,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  PRICE_PERIOD_LABELS,
  PRICE_PERIODS,
  dollarsToCents,
  type ListingInput,
  type OwnerListing,
  addDays,
  jamaicaToday,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Checkbox, SelectField, TextAreaField } from '@/components/ui/fields';
import { TextField } from '@/components/ui/TextField';
import { useCategories, useParishes } from '@/features/catalog/hooks';
import { ApiError } from '@/lib/api';
import { FieldError } from '@/components/ui/FieldError';
import { AmountField } from '@/components/ui/SpecialFields';

const money = (required: boolean) =>
  z
    .string()
    .trim()
    .refine(
      (v) => (v === '' ? !required : (dollarsToCents(v) ?? 0) > 0),
      required ? 'Enter a price, e.g. 4500' : 'Enter an amount like 10000, or leave it blank',
    );

/** The form works with strings (what inputs produce); `toInput` converts to the API shape. */
const formSchema = z
  .object({
    title: z.string().trim().min(5, 'Use at least 5 characters').max(120),
    categoryId: z.string().min(1, 'Choose a category'),
    description: z
      .string()
      .trim()
      .min(
        DESCRIPTION_MIN_LENGTH,
        `Describe the item in at least ${DESCRIPTION_MIN_LENGTH} characters`,
      )
      .max(DESCRIPTION_MAX_LENGTH),
    price: money(true),
    pricePeriod: z.enum(PRICE_PERIODS),
    parishId: z.string().min(1, 'Choose a parish'),
    pickupAvailable: z.boolean(),
    deliveryAvailable: z.boolean(),
    deliveryNotes: z.string().trim().max(500),
    deliveryFee: z
      .string()
      .trim()
      .refine((v) => v === '' || dollarsToCents(v) !== null, 'Enter an amount, e.g. 1500'),
    availabilityStatus: z.enum(AVAILABILITY_STATUSES),
    /** "YYYY-MM-DD" from the date picker, or '' (optional, "Currently unavailable" only). */
    availableFrom: z.string(),
    conditions: z.string().trim().max(2000),
  })
  .refine((v) => v.pickupAvailable || v.deliveryAvailable, {
    path: ['pickupAvailable'],
    message: 'Choose at least one',
  });

/** The raw (string) values of the form, e.g. for saving an unfinished draft. */
export type ListingFormValues = z.infer<typeof formSchema>;
type FormValues = ListingFormValues;

function toInput(v: FormValues): ListingInput {
  return {
    title: v.title,
    categoryId: Number(v.categoryId),
    description: v.description,
    priceCents: dollarsToCents(v.price)!,
    pricePeriod: v.pricePeriod,
    parishId: Number(v.parishId),
    pickupAvailable: v.pickupAvailable,
    deliveryAvailable: v.deliveryAvailable,
    deliveryNotes: v.deliveryAvailable ? v.deliveryNotes || null : null,
    deliveryFeeCents:
      v.deliveryAvailable && v.deliveryFee !== '' ? dollarsToCents(v.deliveryFee) : null,
    availabilityStatus: v.availabilityStatus,
    availableFrom:
      v.availabilityStatus === 'unavailable' && v.availableFrom ? v.availableFrom : null,
    conditions: v.conditions || null,
  };
}

const centsToField = (cents: number | null) => (cents === null ? '' : String(cents / 100));

function toFormValues(listing?: OwnerListing): FormValues {
  return {
    title: listing?.title ?? '',
    categoryId: listing ? String(listing.categoryId) : '',
    description: listing?.description ?? '',
    price: listing ? centsToField(listing.priceCents) : '',
    pricePeriod: listing?.pricePeriod ?? 'day',
    parishId: listing ? String(listing.parishId) : '',
    pickupAvailable: listing?.pickupAvailable ?? true,
    deliveryAvailable: listing?.deliveryAvailable ?? false,
    deliveryNotes: listing?.deliveryNotes ?? '',
    deliveryFee:
      listing?.deliveryFeeCents === null || listing?.deliveryFeeCents === undefined
        ? ''
        : String(listing.deliveryFeeCents / 100),
    availabilityStatus: listing?.availabilityStatus ?? 'available',
    availableFrom: listing?.availableFrom ?? '',
    conditions: listing?.conditions ?? '',
  };
}

/** API field names that differ from the form's. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  priceCents: 'price',
};

export interface FormAction {
  /** Passed back to `onSubmit` so the page knows which button was pressed. */
  intent: string;
  label: string;
  variant?: 'primary' | 'secondary';
}

export function ListingForm({
  listing,
  submitLabel = 'Save',
  actions,
  pending,
  pendingLabel,
  header,
  initialValues,
  onValuesChange,
  onSubmit,
  blockedReason,
}: {
  listing?: OwnerListing;
  /** Label for the single submit button, when `actions` isn't given. */
  submitLabel?: string;
  /** Several submit buttons, e.g. "Post listing" and "Save as draft". */
  actions?: FormAction[];
  /** The intent currently being processed, or null. */
  pending: string | null | boolean;
  /** Replaces the pending button's label while it runs, e.g. "Uploading 2 of 5…". */
  pendingLabel?: string;
  /** Shown at the top of the form, e.g. a photo picker. */
  header?: ReactNode;
  /** Values to start from instead of the listing's (e.g. a restored draft). */
  initialValues?: Partial<ListingFormValues>;
  /** Called on every change, e.g. to auto-save a draft. */
  onValuesChange?: (values: Partial<ListingFormValues>) => void;
  onSubmit: (input: ListingInput, intent: string) => Promise<unknown>;
  /** When set, the buttons are off and this explains why, right beside them. */
  blockedReason?: ReactNode;
}) {
  const buttons: FormAction[] = actions ?? [{ intent: 'save', label: submitLabel }];
  const intentRef = useRef(buttons[0]!.intent);
  const { data: categories } = useCategories();
  const { data: parishes } = useParishes();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { ...toFormValues(listing), ...initialValues },
  });

  useEffect(() => {
    if (!onValuesChange) return;
    const subscription = watch((values) => onValuesChange(values as Partial<ListingFormValues>));
    return () => subscription.unsubscribe();
  }, [watch, onValuesChange]);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(toInput(values), intentRef.current);
    } catch (error) {
      if (!(error instanceof ApiError))
        return setFormError('Something went wrong. Please try again.');
      let placed = false;
      for (const [field, messages] of Object.entries(error.fieldErrors)) {
        const name = (SERVER_FIELD_MAP[field] ?? field) as keyof FormValues;
        if (name in formSchema.shape && messages[0]) {
          setError(name, { type: 'server', message: messages[0] });
          placed = true;
        }
      }
      if (!placed) setFormError(error.message);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {formError && <Alert tone="error">{formError}</Alert>}
      {header}

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">What are you renting out?</legend>
        <TextField
          label="Title"
          placeholder="e.g. Honda 6500W generator"
          error={errors.title?.message}
          {...register('title')}
        />
        <SelectField
          label="Category"
          error={errors.categoryId?.message}
          {...register('categoryId')}
        >
          <option value="">Choose a category</option>
          {categories?.map((category) =>
            category.children.length ? (
              <optgroup key={category.id} label={category.name}>
                {category.children.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </optgroup>
            ) : (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ),
          )}
        </SelectField>
        <TextAreaField
          label="Description"
          rows={6}
          hint="Brand, model, size, condition, what's included. The more detail, the fewer questions you'll get."
          error={errors.description?.message}
          {...register('description')}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Price</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <AmountField
            label="Rental price (J$)"
            placeholder="4500"
            error={errors.price?.message}
            {...register('price')}
          />
          <SelectField label="Per" error={errors.pricePeriod?.message} {...register('pricePeriod')}>
            {PRICE_PERIODS.map((p) => (
              <option key={p} value={p}>
                {PRICE_PERIOD_LABELS[p].replace('per ', '')}
              </option>
            ))}
          </SelectField>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Location and handover</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Parish" error={errors.parishId?.message} {...register('parishId')}>
            <option value="">Choose a parish</option>
            {parishes?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="space-y-3">
          <Checkbox label="Pick up / meet up" {...register('pickupAvailable')} />
          <Checkbox label="Delivery" {...register('deliveryAvailable')} />
          {errors.pickupAvailable && (
            <FieldError>{errors.pickupAvailable.message ?? ''}</FieldError>
          )}
        </div>
        {watch('deliveryAvailable') && (
          <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <AmountField
              label="Delivery fee"
              adornment="J$"
              placeholder="0 = free"
              error={errors.deliveryFee?.message}
              {...register('deliveryFee')}
            />
            <TextField
              label="Delivery notes (optional)"
              placeholder="e.g. Kingston only"
              maxLength={500}
              error={errors.deliveryNotes?.message}
              {...register('deliveryNotes')}
            />
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Availability and conditions</legend>
        <SelectField
          label="Availability"
          hint="Shown with the date you last updated it. Keep it current so renters can trust it."
          error={errors.availabilityStatus?.message}
          {...register('availabilityStatus')}
        >
          {AVAILABILITY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {AVAILABILITY_LABELS[s]}
            </option>
          ))}
        </SelectField>
        {watch('availabilityStatus') === 'unavailable' && (
          <TextField
            type="date"
            label="Available again on (optional)"
            hint="Renters see “Available from …” and can save it for later. On that day it changes to “Ask owner about dates”."
            min={addDays(jamaicaToday(), 1)}
            max={addDays(jamaicaToday(), 365)}
            error={errors.availableFrom?.message}
            {...register('availableFrom')}
          />
        )}
        <TextAreaField
          label="Rental conditions (optional)"
          rows={3}
          placeholder="e.g. ID required. Return cleaned with a full tank. Late returns charged per day."
          error={errors.conditions?.message}
          {...register('conditions')}
        />
      </fieldset>

      {blockedReason && (
        <div className="border-t border-line pt-6">
          <Alert tone="warning">{blockedReason}</Alert>
        </div>
      )}
      <div
        className={`flex flex-col-reverse gap-3 pt-6 sm:flex-row sm:items-center sm:justify-end ${blockedReason ? '' : 'border-t border-line'}`}
      >
        <p className="text-sm text-subtle sm:mr-auto">
          Listing is free, and it stays up for as long as you want.
        </p>
        {buttons
          .slice()
          .reverse()
          .map((action) => {
            const isPending = pending === true || pending === action.intent;
            return (
              <Button
                key={action.intent}
                type="submit"
                size="lg"
                variant={action.variant ?? 'primary'}
                loading={isPending}
                disabled={Boolean(blockedReason) || (Boolean(pending) && !isPending)}
                onClick={() => (intentRef.current = action.intent)}
              >
                {isPending && pendingLabel ? pendingLabel : action.label}
              </Button>
            );
          })}
      </div>
    </form>
  );
}
