import type { AvailabilityStatus } from '@rentsource/shared';

const STATUS_LABELS: Partial<Record<AvailabilityStatus, string>> = {
  check_with_owner: 'Ask for dates',
  unavailable: 'Unavailable',
};

export function PhotoLabels({
  featured = false,
  status,
  className = 'left-2.5 top-2.5',
}: {
  featured?: boolean;
  status: AvailabilityStatus;
  className?: string;
}) {
  const statusLabel = STATUS_LABELS[status];
  if (!featured && !statusLabel) return null;
  return (
    <span className={`pointer-events-none absolute flex flex-wrap gap-1.5 ${className}`}>
      {featured && <PhotoLabel gold>Featured</PhotoLabel>}
      {statusLabel && <PhotoLabel>{statusLabel}</PhotoLabel>}
    </span>
  );
}

function PhotoLabel({ children, gold = false }: { children: string; gold?: boolean }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold shadow-[0_1px_4px_rgba(0,0,0,0.18)] ${gold ? 'bg-gold-300 text-gold-800' : 'bg-white text-ink'}`}>
      {children}
    </span>
  );
}
