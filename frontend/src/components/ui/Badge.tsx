import type { ReactNode } from 'react';

export type BadgeTone = 'promoted' | 'new' | 'feature';

const tones: Record<BadgeTone, string> = {
  promoted: 'bg-accent-400 text-ink',
  new: 'bg-brand-600 text-white uppercase tracking-wide',
  feature: 'bg-brand-50 text-brand-700 lowercase',
};

export function Badge({
  tone,
  icon,
  children,
}: {
  tone: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[0.6875rem] font-bold leading-none ${tones[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}
