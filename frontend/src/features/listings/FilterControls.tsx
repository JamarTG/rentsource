import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AVAILABILITY_LABELS,
  HANDOVER_FILTER_LABELS,
  HANDOVER_FILTERS,
  NEW_LISTING_DAYS,
  PRICE_PERIOD_LABELS,
  PRICE_PERIODS,
  type HandoverFilter,
} from '@rentsource/shared';
import { Button, pressable } from '@/components/ui/Button';
import { PillToggle } from '@/components/ui/PillToggle';
import { useParishes } from '@/features/catalog/hooks';
import type { Filters } from './useSearchFilters';
import { digitsOnly } from '@/lib/inputs';

const PRICE_RANGES = [
  { label: 'Under J$2,000', min: '', max: '2000' },
  { label: 'J$2,000 to J$5,000', min: '2000', max: '5000' },
  { label: 'J$5,000 to J$10,000', min: '5000', max: '10000' },
  { label: 'J$10,000 to J$25,000', min: '10000', max: '25000' },
  { label: 'Over J$25,000', min: '25000', max: '' },
];

const formatDollars = (v: string) => `J$${Number(v).toLocaleString('en-JM')}`;

function priceLabel(filters: Filters): string | null {
  const { minPrice: min, maxPrice: max } = filters;
  const preset = PRICE_RANGES.find((r) => r.min === (min ?? '') && r.max === (max ?? ''));
  if (preset && (min || max)) return preset.label;
  if (min && max) return `${formatDollars(min)} to ${formatDollars(max)}`;
  if (min) return `Over ${formatDollars(min)}`;
  if (max) return `Under ${formatDollars(max)}`;
  return null;
}

const periodLabel = (p: string) =>
  PRICE_PERIOD_LABELS[p as keyof typeof PRICE_PERIOD_LABELS].replace('per ', 'Per ');

interface FilterProps {
  filters: Filters;
  onChange: (changes: Filters) => void;
}

function ChevronDown({ open }: { open?: boolean }) {
  return (
    <svg
      className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function RadioList({
  name,
  value,
  options,
  onSelect,
}: {
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onSelect: (value: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {options.map((option) => (
        <li key={option.value || 'any'}>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onSelect(option.value)}
              className="size-[1.125rem] accent-ink"
            />
            <span className="text-sm">{option.label}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function FilterPill({
  label,
  activeLabel,
  children,
}: {
  label: string;
  activeLabel: string | null;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const active = activeLabel !== null;
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium ${pressable} ${
          active
            ? 'border-ink bg-ink text-white'
            : 'border-ink/25 bg-white text-ink/75 hover:border-ink/40 hover:text-ink'
        }`}
      >
        {active ? activeLabel : <span className="lowercase">{label}</span>}
        <ChevronDown open={open} />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute left-0 top-full z-40 mt-2 w-80 border border-line bg-white p-2 shadow-lg"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function LocationOptions({ filters, onChange, onDone }: FilterProps & { onDone?: () => void }) {
  const { data: parishes } = useParishes();
  return (
    <RadioList
      name="parish"
      value={filters.parish ?? ''}
      options={[
        { value: '', label: 'All of Jamaica' },
        ...(parishes ?? []).map((p) => ({ value: p.slug, label: p.name })),
      ]}
      onSelect={(parish) => {
        onChange({ parish });
        onDone?.();
      }}
    />
  );
}

function PriceOptions({ filters, onChange, onDone }: FilterProps & { onDone?: () => void }) {
  const [min, setMin] = useState(filters.minPrice ?? '');
  const [max, setMax] = useState(filters.maxPrice ?? '');

  useEffect(() => {
    setMin((current) =>
      current.replace(/\D/g, '') === (filters.minPrice ?? '') ? current : (filters.minPrice ?? ''),
    );
  }, [filters.minPrice]);
  useEffect(() => {
    setMax((current) =>
      current.replace(/\D/g, '') === (filters.maxPrice ?? '') ? current : (filters.maxPrice ?? ''),
    );
  }, [filters.maxPrice]);
  const current = PRICE_RANGES.findIndex(
    (r) => r.min === (filters.minPrice ?? '') && r.max === (filters.maxPrice ?? ''),
  );
  const hasCustom = Boolean(filters.minPrice || filters.maxPrice) && current === -1;
  const digits = (v: string) => v.replace(/\D/g, '');

  useEffect(() => {
    const nextMin = digits(min);
    const nextMax = digits(max);
    if (nextMin === (filters.minPrice ?? '') && nextMax === (filters.maxPrice ?? '')) return;
    const timer = setTimeout(() => onChange({ minPrice: nextMin, maxPrice: nextMax }), 600);
    return () => clearTimeout(timer);
  }, [min, max, filters.minPrice, filters.maxPrice, onChange]);

  const applyCustom = (event: FormEvent) => {
    event.preventDefault();
    onChange({ minPrice: digits(min), maxPrice: digits(max) });
    onDone?.();
  };

  return (
    <div>
      <RadioList
        name="price"
        value={
          hasCustom
            ? 'custom'
            : current >= 0 && (filters.minPrice || filters.maxPrice)
              ? String(current)
              : ''
        }
        options={[
          { value: '', label: 'Any price' },
          ...PRICE_RANGES.map((r, i) => ({ value: String(i), label: r.label })),
        ]}
        onSelect={(value) => {
          const range = value === '' ? { min: '', max: '' } : PRICE_RANGES[Number(value)]!;
          onChange({ minPrice: range.min, maxPrice: range.max });
          onDone?.();
        }}
      />
      <form
        onSubmit={applyCustom}
        className="mt-2 space-y-3 border-t border-line px-2 pt-3"
      >
        <div className="space-y-2">
          <label className="block text-xs font-medium text-subtle">
            Min
            <span className="mt-1 flex h-9 items-center rounded-full border border-ink/25 bg-white transition-colors focus-within:border-ink/60 hover:border-ink/40">
              <span className="pl-3.5 text-sm font-medium text-ink/70">J$</span>
              <input
                inputMode="numeric"
                placeholder="0"
                value={min}
                onChange={(e) => setMin(digitsOnly(e.target.value))}
                className="h-full w-full min-w-0 bg-transparent pl-1.5 pr-3.5 text-sm font-medium text-ink placeholder:font-medium placeholder:text-ink/55 focus:outline-none"
                aria-label="Minimum price in Jamaican dollars"
              />
            </span>
          </label>
          <label className="block text-xs font-medium text-subtle">
            Max
            <span className="mt-1 flex h-9 items-center rounded-full border border-ink/25 bg-white transition-colors focus-within:border-ink/60 hover:border-ink/40">
              <span className="pl-3.5 text-sm font-medium text-ink/70">J$</span>
              <input
                inputMode="numeric"
                placeholder="Any"
                value={max}
                onChange={(e) => setMax(digitsOnly(e.target.value))}
                className="h-full w-full min-w-0 bg-transparent pl-1.5 pr-3.5 text-sm font-medium text-ink placeholder:font-medium placeholder:text-ink/55 focus:outline-none"
                aria-label="Maximum price in Jamaican dollars"
              />
            </span>
          </label>
        </div>
        <Button type="submit" variant="secondary" size="sm" className="w-full">
          Apply
        </Button>
      </form>
    </div>
  );
}

function PeriodOptions({ filters, onChange, onDone }: FilterProps & { onDone?: () => void }) {
  return (
    <RadioList
      name="period"
      value={filters.period ?? ''}
      options={[
        { value: '', label: 'Any period' },
        ...PRICE_PERIODS.map((p) => ({ value: p, label: periodLabel(p) })),
      ]}
      onSelect={(period) => {
        onChange({ period });
        onDone?.();
      }}
    />
  );
}

function AvailabilityOptions({ filters, onChange, onDone }: FilterProps & { onDone?: () => void }) {
  return (
    <RadioList
      name="available"
      value={filters.available ?? ''}
      options={[
        { value: '', label: 'Any availability' },
        { value: '1', label: `${AVAILABILITY_LABELS.available} now` },
      ]}
      onSelect={(available) => {
        onChange({ available });
        onDone?.();
      }}
    />
  );
}

function HandoverOptions({ filters, onChange, onDone }: FilterProps & { onDone?: () => void }) {
  return (
    <RadioList
      name="handover"
      value={filters.handover ?? ''}
      options={[
        { value: '', label: 'Any' },
        ...HANDOVER_FILTERS.map((h) => ({ value: h, label: HANDOVER_FILTER_LABELS[h] })),
      ]}
      onSelect={(handover) => {
        onChange({ handover });
        onDone?.();
      }}
    />
  );
}

function NewOptions({ filters, onChange }: FilterProps) {
  return (
    <RadioList
      name="new"
      value={filters.new ?? ''}
      options={[
        { value: '', label: 'Any time' },
        { value: '1', label: `Listed in the last ${NEW_LISTING_DAYS} days` },
      ]}
      onSelect={(value) => onChange({ new: value })}
    />
  );
}

const handoverLabel = (value: string | undefined) =>
  value && value in HANDOVER_FILTER_LABELS
    ? HANDOVER_FILTER_LABELS[value as HandoverFilter]
    : null;

export function FilterPills({
  filters,
  onChange,
  onOpenAll,
  activeCount,
}: FilterProps & { onOpenAll: () => void; activeCount: number }) {
  const { data: parishes } = useParishes();
  const parishName = parishes?.find((p) => p.slug === filters.parish)?.name ?? null;

  const smallScreenCount = activeCount + (filters.category ? 1 : 0);

  return (
    <div className="pb-2">
      <div className="hidden flex-wrap gap-2 lg:flex">
        <FilterPill label="Location" activeLabel={parishName}>
          {(close) => (
            <div className="max-h-80 overflow-y-auto">
              <LocationOptions filters={filters} onChange={onChange} onDone={close} />
            </div>
          )}
        </FilterPill>
        <FilterPill label="Price" activeLabel={priceLabel(filters)}>
          {(close) => <PriceOptions filters={filters} onChange={onChange} onDone={close} />}
        </FilterPill>
        <FilterPill
          label="Rental period"
          activeLabel={filters.period ? periodLabel(filters.period) : null}
        >
          {(close) => <PeriodOptions filters={filters} onChange={onChange} onDone={close} />}
        </FilterPill>
        <FilterPill label="Availability" activeLabel={filters.available ? 'Available now' : null}>
          {(close) => <AvailabilityOptions filters={filters} onChange={onChange} onDone={close} />}
        </FilterPill>
        <FilterPill label="Delivery / pickup" activeLabel={handoverLabel(filters.handover)}>
          {(close) => <HandoverOptions filters={filters} onChange={onChange} onDone={close} />}
        </FilterPill>
        <PillToggle
          active={Boolean(filters.new)}
          onClick={() => onChange({ new: filters.new ? '' : '1' })}
        >
          New listings
        </PillToggle>
      </div>
      <button
        type="button"
        onClick={onOpenAll}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium lowercase lg:hidden ${pressable} ${
          smallScreenCount > 0
            ? 'border-ink bg-ink text-white'
            : 'border-ink/25 bg-white text-ink/75 hover:border-ink/40 hover:text-ink'
        }`}
      >
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        Filters{smallScreenCount > 0 && ` (${smallScreenCount})`}
      </button>
    </div>
  );
}

export function AllFilters({
  filters,
  onChange,
  categoryNav,
}: FilterProps & { categoryNav: ReactNode }) {
  const section = (title: string, content: ReactNode) => (
    <section className="border-b border-line py-4 first:pt-0 last:border-0">
      <h3 className="mb-2 font-bold">{title}</h3>
      {content}
    </section>
  );
  return (
    <div>
      <div className="border-b border-line pb-4 lg:hidden">{categoryNav}</div>
      {section('Location', <LocationOptions filters={filters} onChange={onChange} />)}
      {section('Price', <PriceOptions filters={filters} onChange={onChange} />)}
      {section('Rental period', <PeriodOptions filters={filters} onChange={onChange} />)}
      {section('Availability', <AvailabilityOptions filters={filters} onChange={onChange} />)}
      {section('Delivery / pickup', <HandoverOptions filters={filters} onChange={onChange} />)}
      {section('Listed', <NewOptions filters={filters} onChange={onChange} />)}
    </div>
  );
}

export function SortControl({
  value,
  hasQuery,
  onChange,
}: {
  value?: string;
  hasQuery: boolean;
  onChange: (sort: string) => void;
}) {
  const options = [
    ...(hasQuery
      ? [
          { value: '', label: 'Best match' },
          { value: 'newest', label: 'Newest first' },
        ]
      : [{ value: '', label: 'Newest first' }]),
    { value: 'price_asc', label: 'Price: lowest first' },
    { value: 'price_desc', label: 'Price: highest first' },
  ];
  const current = options.find((o) => o.value === (value ?? '')) ?? options[0]!;
  return (
    <label className="relative inline-flex items-center gap-1.5 text-sm font-bold">
      <svg
        className="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        aria-hidden="true"
      >
        <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" />
      </svg>
      <span className="whitespace-nowrap">Sort: {current.label}</span>
      <ChevronDown />
      <select
        value={current.value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
        aria-label="Sort results"
      >
        {options.map((o) => (
          <option key={o.value || 'default'} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export type ViewMode = 'grid' | 'list';

export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  const button = (mode: ViewMode, label: string, path: string) => (
    <button
      type="button"
      onClick={() => onChange(mode)}
      aria-pressed={value === mode}
      aria-label={label}
      className={`rounded-full p-1.5 ${value === mode ? 'bg-ink text-white' : 'text-ink hover:bg-surface'}`}
    >
      <svg
        className="size-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Results layout">
      {button('grid', 'Grid view', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')}
      {button('list', 'List view', 'M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11')}
    </div>
  );
}
