import type { ReactNode } from 'react';
import { CheckCircleIcon, ErrorIcon, InfoIcon, WarningIcon } from './icons';

type Tone = 'info' | 'success' | 'warning' | 'error';

/** Soft tinted panel; the icon and border carry the meaning, the text stays dark and readable. */
const tones: Record<Tone, { panel: string; icon: ReactNode }> = {
  info: { panel: 'border-line bg-surface', icon: <InfoIcon className="size-5 text-subtle" /> },
  success: {
    panel: 'border-brand-600/25 bg-brand-50',
    icon: <CheckCircleIcon className="size-5 text-brand-600" />,
  },
  // Calm grey panel; only the icon is coral, so warnings never look like errors.
  warning: {
    panel: 'border-line bg-surface',
    icon: <WarningIcon className="size-5 text-accent-600" />,
  },
  error: {
    panel: 'border-danger/25 bg-danger-50',
    icon: <ErrorIcon className="size-5 text-danger" />,
  },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: Tone;
  /** Optional bold first line. */
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const { panel, icon } = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex gap-3 rounded-xl border px-4 py-3 text-sm text-ink ${panel} ${className}`}
    >
      <span className="mt-px shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
      </div>
    </div>
  );
}
