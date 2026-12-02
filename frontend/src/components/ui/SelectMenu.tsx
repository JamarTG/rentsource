import type { ReactNode } from 'react';
import { pressable } from './Button';
import { DropdownMenu, menuItemClass } from './DropdownMenu';
import { CheckIcon } from './icons';

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectMenu({
  value,
  options,
  onChange,
  label,
  trigger,
  align = 'left',
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  label: string;
  trigger?: (current: SelectOption | undefined) => ReactNode;
  align?: 'left' | 'right';
}) {
  const current = options.find((o) => o.value === value);
  const active = Boolean(value);
  return (
    <DropdownMenu
      align={align}
      triggerClassName={
        trigger
          ? ''
          : `h-9 gap-1.5 rounded-full border px-4 text-sm font-medium lowercase ${pressable} ${
              active
                ? 'border-ink bg-ink text-white'
                : 'border-ink/25 bg-white text-ink/75 hover:border-ink/40 hover:text-ink'
            }`
      }
      label={
        <span
          aria-label={`${label}: ${current?.label ?? ''}`}
          title={current?.label}
          className={trigger ? '' : 'block max-w-[14rem] truncate'}
        >
          {trigger ? trigger(current) : (current?.label ?? label)}
        </span>
      }
    >
      {(close) => (
        <ul
          role="listbox"
          aria-label={label}
          className="scrollbar-brand max-h-[26rem] overflow-y-auto"
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <li key={option.value || 'any'} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={`${menuItemClass} lowercase`}
                  onClick={() => {
                    onChange(option.value);
                    close();
                  }}
                >
                  <span className="min-w-0 flex-1 truncate" title={option.label}>
                    {option.label}
                  </span>
                  {selected && <CheckIcon className="size-4" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DropdownMenu>
  );
}
