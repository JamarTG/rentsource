import type { ReactNode } from 'react';
import { pressable } from './Button';
import { CheckIcon, PlusIcon } from './icons';

export function PillToggle({
  active,
  onClick,
  checkable = false,
  children,
}: {
  active: boolean;
  onClick: () => void;
  checkable?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-9 max-w-[16rem] shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium lowercase ${pressable} ${
        active
          ? 'border-ink bg-ink text-white'
          : 'border-ink/25 bg-white text-ink/75 hover:border-ink/40 hover:text-ink'
      }`}
    >
      {checkable &&
        (active ? (
          <CheckIcon className="-ml-1 size-3.5" />
        ) : (
          <PlusIcon className="-ml-1 size-3.5" />
        ))}
      <span className="truncate">{children}</span>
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
