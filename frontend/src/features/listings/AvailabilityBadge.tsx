import type { ReactNode } from 'react';
import type { AvailabilityStatus } from '@rentsource/shared';
import { CalendarIcon, CheckIcon, XIcon } from '@/components/ui/icons';

const STYLES: Record<AvailabilityStatus, { label: string; className: string; icon: ReactNode }> = {
  available: {
    label: 'Available',
    className: 'bg-brand-600 text-white',
    icon: <CheckIcon className="size-3" />,
  },
  check_with_owner: {
    label: 'Ask for dates',
    className: 'bg-white/95 text-ink',
    icon: <CalendarIcon className="size-3" />,
  },
  unavailable: {
    label: 'Unavailable',
    className: 'bg-ink/85 text-white',
    icon: <XIcon className="size-3" />,
  },
};

export function AvailabilityBadge({
  status,
  className = 'left-2 top-2',
}: {
  status: AvailabilityStatus;
  className?: string;
}) {
  const { label, className: tone, icon } = STYLES[status];
  return (
    <span
      className={`pointer-events-none absolute inline-flex h-6 items-center gap-1 rounded-full px-2 text-[0.6875rem] font-bold lowercase shadow-sm ${tone} ${className}`}
    >
      {icon}
      {label}
    </span>
  );
}
