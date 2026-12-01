import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AVAILABILITY_LABELS, PRICE_PERIOD_LABELS, PRICE_PERIODS } from '@rentsource/shared';
import { useParishes } from '@/features/catalog/hooks';
import type { Filters } from './useSearchFilters';

/** Preset price ranges in whole Jamaican dollars ("" = no bound). */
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

// ------------------------------------------------------------------ building blocks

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

/** A list of radio options. The first option should be the "any" choice with value "". */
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

/** Rounded filter button that opens a small popover underneath it. */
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
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${
          active
            ? 'border-ink bg-ink text-white'
            : 'border-ink/60 bg-white text-ink hover:border-ink'
        }`}
      >
        {active ? activeLabel : label}
        <ChevronDown open={open} />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute left-0 top-full z-40 mt-2 w-64 rounded-xl border border-line bg-white p-2 shadow-lg"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ individual filters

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
  const current = PRICE_RANGES.findIndex(
    (r) => r.min === (filters.minPrice ?? '') && r.max === (filters.maxPrice ?? ''),
  );
  const hasCustom = Boolean(filters.minPrice || filters.maxPrice) && current === -1;
  const digits = (v: string) => v.replace(/\D/g, '');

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
        className="mt-2 flex items-center gap-1.5 border-t border-line px-2 pt-3"
      >
        <label className="sr-only" htmlFor="price-min">
          Minimum J$
        </label>
        <input
          id="price-min"
          inputMode="numeric"
          placeholder="J$ min"
          value={min}
          onChange={(e) => setMin(e.target.value)}
          className="h-9 w-full min-w-0 rounded-lg border border-ink/25 px-2 text-sm focus:border-ink focus:outline-none"
        />
        <label className="sr-only" htmlFor="price-max">
          Maximum J$
        </label>
        <input
          id="price-max"
          inputMode="numeric"
          placeholder="J$ max"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          className="h-9 w-full min-w-0 rounded-lg border border-ink/25 px-2 text-sm focus:border-ink focus:outline-none"
        />
        <button
          type="submit"
          className="h-9 shrink-0 rounded-full bg-ink px-3 text-sm font-medium text-white"
        >
          Go
        </button>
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
        { value: '1', label: `${AVAILABILITY_LABELS.available} now (as marked by owner)` },
      ]}
      onSelect={(available) => {
        onChange({ available });
        onDone?.();
      }}
    />
  );
}

// ------------------------------------------------------------------ public components

/** The row of rounded filter buttons above the results. */
export function FilterPills({
  filters,
  onChange,
  onOpenAll,
  activeCount,
}: FilterProps & { onOpenAll: () => void; activeCount: number }) {
  const { data: parishes } = useParishes();
  const parishName = parishes?.find((p) => p.slug === filters.parish)?.name ?? null;

  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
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
      <button
        type="button"
        onClick={onOpenAll}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-ink/60 bg-white px-4 text-sm font-medium hover:border-ink"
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
        All filters{activeCount > 0 && ` (${activeCount})`}
      </button>
    </div>
  );
}

/** Every filter stacked, for the "All filters" panel (and the only way to filter on phones). */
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
      {section(
        'Price',
        <PriceOptions
          key={`${filters.minPrice}-${filters.maxPrice}`}
          filters={filters}
          onChange={onChange}
        />,
      )}
      {section('Rental period', <PeriodOptions filters={filters} onChange={onChange} />)}
      {section('Availability', <AvailabilityOptions filters={filters} onChange={onChange} />)}
    </div>
  );
}

/** "Sort: Best match ⌄" as a borderless select. */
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
      <span>Sort: {current.label}</span>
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
