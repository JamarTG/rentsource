import { useState, type FormEvent } from 'react';
import {
  PROMOTION_DESCRIPTIONS,
  PROMOTION_LABELS,
  PROMOTION_MAX_DAYS,
  PROMOTION_TYPES,
  formatDate,
  type AdminListing,
  type PromotionType,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Tag } from '@/components/ui/Tag';
import { useEndPromotion, useGrantPromotion } from './hooks';
import { digitsOnly } from '@/lib/inputs';

/**
 * Admin controls for paid placement on a live listing: current promotions (with End) and
 * a form to grant a new one. Used until owners can buy promotions online.
 */
export function PromotePanel({ listing }: { listing: AdminListing }) {
  const grant = useGrantPromotion(listing.id);
  const end = useEndPromotion();
  const [type, setType] = useState<PromotionType>('featured');
  const [days, setDays] = useState('7');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    grant.mutate({ type, days: Number(days) });
  };

  return (
    <div className="mt-4 rounded-xl bg-white p-4">
      <h3 className="text-sm font-bold">Promotion</h3>

      {listing.promotions.length > 0 && (
        <ul className="mt-2 space-y-2">
          {listing.promotions.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
              <Tag tone={p.isActive ? 'positive' : 'neutral'}>{PROMOTION_LABELS[p.type]}</Tag>
              <span className="text-subtle">
                {p.isActive ? 'Running' : `Starts ${formatDate(p.startsAt)}`} · ends{' '}
                {formatDate(p.endsAt)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="!text-danger"
                onClick={() => end.mutate(p.id)}
                disabled={end.isPending}
              >
                End
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Type</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as PromotionType)}
            className="h-9 rounded-full border border-ink/25 bg-white px-3 text-sm focus:border-ink/60 focus:outline-none"
          >
            {PROMOTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {PROMOTION_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Days</span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={String(PROMOTION_MAX_DAYS).length}
            value={days}
            onChange={(e) => setDays(digitsOnly(e.target.value))}
            className="h-9 w-20 rounded-full border border-ink/25 bg-white px-3 text-sm focus:border-ink/60 focus:outline-none"
          />
        </label>
        <Button type="submit" size="sm" loading={grant.isPending}>
          {listing.promotions.some((p) => p.type === type) ? 'Extend' : 'Promote'}
        </Button>
      </form>
      <p className="mt-2 text-xs text-subtle">{PROMOTION_DESCRIPTIONS[type]}</p>

      {(grant.error || end.error) && (
        <Alert tone="error" className="mt-3">
          {(grant.error ?? end.error)?.message}
        </Alert>
      )}
    </div>
  );
}
