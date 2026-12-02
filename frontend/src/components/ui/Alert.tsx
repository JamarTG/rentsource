import type { ReactNode } from 'react';
import { CheckCircleIcon, ErrorIcon, InfoIcon, WarningIcon } from './icons';

type Tone = 'info' | 'success' | 'warning' | 'error';

const icons: Record<Tone, ReactNode> = {
  info: <InfoIcon className="size-[1.125rem] text-subtle" />,
  success: <CheckCircleIcon className="size-[1.125rem] text-brand-strong" />,
  warning: <WarningIcon className="size-[1.125rem] text-accent-600" />,
  error: <ErrorIcon className="size-[1.125rem] text-danger" />,
};

export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex gap-2 text-sm text-ink motion-safe:animate-fade-in ${className}`}
    >
      <span className="mt-px shrink-0">{icons[tone]}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
      </div>
    </div>
  );
}
