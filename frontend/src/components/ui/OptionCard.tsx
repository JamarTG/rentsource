import type { ReactNode } from 'react';

export function OptionCard({
  name,
  checked,
  onChange,
  title,
  description,
  aside,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 transition-colors ${
        checked ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/60'
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="size-[1.125rem] shrink-0 accent-ink"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        {description && <span className="block text-sm text-subtle">{description}</span>}
      </span>
      {aside && <span className="shrink-0 font-bold">{aside}</span>}
    </label>
  );
}
