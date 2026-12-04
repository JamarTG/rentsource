import type { ReactNode } from 'react';
import type { AvailabilityStatus } from '@rentsource/shared';
import { StarIcon } from '@/components/ui/icons';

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
      {featured && (
        <PhotoLabel gold>
          <StarIcon className="size-3" />
          Featured
        </PhotoLabel>
      )}
      {statusLabel && <PhotoLabel>{statusLabel}</PhotoLabel>}
    </span>
  );
}

export function PhotoLabel({ children, gold = false }: { children: ReactNode; gold?: boolean }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1 text-xs font-semibold shadow-[0_1px_4px_rgba(0,0,0,0.18)] ${gold ? 'px-2 bg-linear-to-b from-gold-100/85 via-gold-300/80 to-gold-500/80 text-gold-800 backdrop-blur-md' : 'rounded-full px-2.5 bg-white text-ink'}`}
    >
      {children}
    </span>
  );
}
