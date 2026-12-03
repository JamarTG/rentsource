import { useState, type FormEvent } from 'react';
import {
  dollarsToCents,
  formatJMD,
  PACKAGE_KIND_LABELS,
  SELLABLE_PACKAGE_KINDS,
  type ListingPackage,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { BackLink } from '@/components/ui/BackLink';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { SelectField } from '@/components/ui/fields';
import { PageHeader } from '@/components/ui/PageHeader';
import { AmountField, WholeNumberField } from '@/components/ui/SpecialFields';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { TextField } from '@/components/ui/TextField';
import { useAdminPackages, useCreatePackage, useUpdatePackage } from '@/features/payments/hooks';
import { ApiError } from '@/lib/api';

/** Listing periods are no longer sold (listing is free), so they're not offered here. */
type SellableKind = (typeof SELLABLE_PACKAGE_KINDS)[number];

interface Draft {
  kind: SellableKind;
  name: string;
  days: string;
  price: string;
}

const emptyDraft: Draft = { kind: 'featured', name: '', days: '', price: '' };

const toDraft = (p: ListingPackage): Draft => ({
  kind: p.kind as SellableKind,
  name: p.name,
  days: String(p.durationDays),
  price: String(p.priceCents / 100),
});

function draftToInput(draft: Draft) {
  return {
    kind: draft.kind,
    name: draft.name.trim(),
    durationDays: Number(draft.days),
    priceCents: dollarsToCents(draft.price) ?? Number.NaN,
  };
}

function fieldError(error: unknown, field: string): string | undefined {
  return error instanceof ApiError ? error.fieldErrors[field]?.[0] : undefined;
}

export function AdminPackagesPage() {
  const { data: packages, isPending, isError } = useAdminPackages();

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        before={<BackLink to="/admin/listings">Back to moderation</BackLink>}
        title="Packages and prices"
        description="What owners can buy. Price changes apply to new purchases only."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-5">
          {isPending && <PageSpinner />}
          {isError && <Alert tone="error">Couldn't load packages.</Alert>}
          {packages &&
            SELLABLE_PACKAGE_KINDS.map((kind) => (
              <Card key={kind}>
                <h2 className="text-lg font-bold">{PACKAGE_KIND_LABELS[kind]}</h2>
                {packages.filter((p) => p.kind === kind).length === 0 ? (
                  <p className="mt-2 text-sm text-subtle">
                    No packages yet. Owners won't see this option.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {packages
                      .filter((p) => p.kind === kind)
                      .map((p) => (
                        <PackageRow key={p.id} pkg={p} />
                      ))}
                  </ul>
                )}
              </Card>
            ))}
        </div>
        <Card>
          <h2 className="text-lg font-bold">Add a package</h2>
          <PackageForm submitLabel="Add package" initial={emptyDraft} />
        </Card>
      </div>
    </Container>
  );
}

function PackageRow({ pkg }: { pkg: ListingPackage }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdatePackage();

  if (editing) {
    return (
      <li className="rounded-xl bg-white p-4">
        <PackageForm
          submitLabel="Save"
          initial={toDraft(pkg)}
          packageId={pkg.id}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{pkg.name}</p>
        <p className="text-sm text-subtle">
          {pkg.durationDays} {pkg.durationDays === 1 ? 'day' : 'days'}
        </p>
      </div>
      <span className="font-bold">{formatJMD(pkg.priceCents)}</span>
      <Tag tone={pkg.isActive ? 'positive' : 'neutral'}>{pkg.isActive ? 'On sale' : 'Hidden'}</Tag>
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          loading={update.isPending}
          onClick={() => update.mutate({ id: pkg.id, isActive: !pkg.isActive })}
        >
          {pkg.isActive ? 'Hide' : 'Put on sale'}
        </Button>
      </div>
      {update.error && (
        <Alert tone="error" className="w-full">
          {update.error.message}
        </Alert>
      )}
    </li>
  );
}

function PackageForm({
  initial,
  submitLabel,
  packageId,
  onDone,
}: {
  initial: Draft;
  submitLabel: string;
  packageId?: number;
  onDone?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const create = useCreatePackage();
  const update = useUpdatePackage();
  const mutation = packageId ? update : create;
  const set = (field: keyof Draft) => (value: string) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = draftToInput(draft);
    const options = {
      onSuccess: () => {
        if (packageId) onDone?.();
        else setDraft(emptyDraft);
      },
    };
    if (packageId) update.mutate({ id: packageId, ...input }, options);
    else create.mutate(input, options);
  };

  const error = mutation.error;
  return (
    <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
      <SelectField
        label="For"
        value={draft.kind}
        onChange={(e) => set('kind')(e.target.value)}
        error={fieldError(error, 'kind')}
      >
        {SELLABLE_PACKAGE_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {PACKAGE_KIND_LABELS[kind]}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Name"
        placeholder="e.g. 30 days"
        maxLength={80}
        value={draft.name}
        onChange={(e) => set('name')(e.target.value)}
        error={fieldError(error, 'name')}
      />
      <div className="grid grid-cols-2 gap-3">
        <WholeNumberField
          label="Days"
          maxLength={3}
          value={draft.days}
          onChange={(e) => set('days')(e.target.value)}
          error={fieldError(error, 'durationDays')}
        />
        <AmountField
          label="Price"
          adornment="J$"
          value={draft.price}
          onChange={(e) => set('price')(e.target.value)}
          error={fieldError(error, 'priceCents')}
        />
      </div>
      {error && !(error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) && (
        <Alert tone="error">{error.message}</Alert>
      )}
      <div className="flex gap-2">
        <Button type="submit" loading={mutation.isPending}>
          {submitLabel}
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
