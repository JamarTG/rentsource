import type { ReactNode } from 'react';
import { pressable } from './Button';

export function PillToggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium lowercase ${pressable} ${
        active ? 'border-ink bg-ink text-white' : 'border-ink/25 bg-white text-ink/75 hover:border-ink/40 hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

export function PillRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {children}
    </div>
  );
}
