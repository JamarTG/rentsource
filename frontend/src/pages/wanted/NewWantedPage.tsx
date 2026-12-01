import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  dollarsToCents,
  jamaicaToday,
  PRICE_PERIOD_LABELS,
  PRICE_PERIODS,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { BackLink } from '@/components/ui/BackLink';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { SelectField, TextAreaField } from '@/components/ui/fields';
import { PageHeader } from '@/components/ui/PageHeader';
import { AmountField } from '@/components/ui/SpecialFields';
import { TextField } from '@/components/ui/TextField';
import { ConfirmEmailNote } from '@/features/auth/ConfirmEmailNote';
import { useCurrentUser } from '@/features/auth/hooks';
import { useCategories, useParishes } from '@/features/catalog/hooks';
import { useCreateWanted } from '@/features/wanted/hooks';
import { ApiError } from '@/lib/api';

export function NewWantedPage() {
  const { data: user } = useCurrentUser();
  const { data: categories } = useCategories();
  const { data: parishes } = useParishes();
  const create = useCreateWanted();
  const navigate = useNavigate();
  const today = jamaicaToday();
  const [v, setV] = useState({
    title: '',
    description: '',
    categoryId: '',
    parishId: '',
    budget: '',
    budgetPeriod: 'day',
    neededFrom: '',
    neededUntil: '',
  });
  const set = (key: keyof typeof v) => (value: string) => setV((s) => ({ ...s, [key]: value }));
  const fieldError = (field: string) =>
    create.error instanceof ApiError ? create.error.fieldErrors[field]?.[0] : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const budgetCents = v.budget ? dollarsToCents(v.budget) : null;
    create.mutate(
      {
        title: v.title,
        description: v.description,
        categoryId: Number(v.categoryId),
        parishId: Number(v.parishId),
        budgetCents,
        budgetPeriod: budgetCents ? (v.budgetPeriod as (typeof PRICE_PERIODS)[number]) : null,
        neededFrom: v.neededFrom || null,
        neededUntil: v.neededUntil || null,
      },
      { onSuccess: ({ post }) => navigate(`/wanted/${post.id}`, { replace: true }) },
    );
  };

  const hasFieldErrors =
    create.error instanceof ApiError && Object.keys(create.error.fieldErrors).length > 0;

  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader before={<BackLink to="/wanted">Wanted</BackLink>} title="Post what you need" />
      {user && !user.emailVerified ? (
        <ConfirmEmailNote action="post" />
      ) : (
        <Card>
          <form onSubmit={submit} noValidate className="space-y-4">
            <TextField
              label="What do you need?"
              placeholder="e.g. Pressure washer for a weekend"
              maxLength={120}
              value={v.title}
              onChange={(e) => set('title')(e.target.value)}
              error={fieldError('title')}
            />
            <TextAreaField
              label="Details"
              rows={3}
              maxLength={2000}
              value={v.description}
              onChange={(e) => set('description')(e.target.value)}
              error={fieldError('description')}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Category"
                value={v.categoryId}
                onChange={(e) => set('categoryId')(e.target.value)}
                error={fieldError('categoryId')}
              >
                <option value="">Choose</option>
                {categories?.map((c) =>
                  c.children.length ? (
                    <optgroup key={c.id} label={c.name}>
                      <option value={c.id}>Any {c.name.toLowerCase()}</option>
                      {c.children.map((child) => (
                        <option key={child.id} value={child.id}>
                          {child.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ),
                )}
              </SelectField>
              <SelectField
                label="Parish"
                value={v.parishId}
                onChange={(e) => set('parishId')(e.target.value)}
                error={fieldError('parishId')}
              >
                <option value="">Choose</option>
                {parishes?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
              <AmountField
                label="Budget (optional)"
                adornment="J$"
                value={v.budget}
                onChange={(e) => set('budget')(e.target.value)}
                error={fieldError('budgetCents')}
              />
              <SelectField
                label="Per"
                value={v.budgetPeriod}
                onChange={(e) => set('budgetPeriod')(e.target.value)}
                error={fieldError('budgetPeriod')}
              >
                {PRICE_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {PRICE_PERIOD_LABELS[p].replace(/^per /, '')}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="From (optional)"
                type="date"
                min={today}
                value={v.neededFrom}
                onChange={(e) => set('neededFrom')(e.target.value)}
                error={fieldError('neededFrom')}
              />
              <TextField
                label="Until (optional)"
                type="date"
                min={v.neededFrom || today}
                value={v.neededUntil}
                onChange={(e) => set('neededUntil')(e.target.value)}
                error={fieldError('neededUntil')}
              />
            </div>
            {create.error && !hasFieldErrors && <Alert tone="error">{create.error.message}</Alert>}
            <Button type="submit" size="lg" className="w-full" loading={create.isPending}>
              Post
            </Button>
          </form>
        </Card>
      )}
    </Container>
  );
}
