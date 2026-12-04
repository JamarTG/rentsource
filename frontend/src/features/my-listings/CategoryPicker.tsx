import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { guessCategory, searchCategories, type Category } from '@rentsource/shared';
import { FieldError } from '@/components/ui/FieldError';

interface Option {
  id: number;
  slug: string;
  name: string;
  parentName: string | null;
}

/** Categories an owner can file under: subcategories, or top-level ones without any. */
function selectableOptions(categories: Category[]): Option[] {
  return categories.flatMap((c): Option[] =>
    c.children.length
      ? c.children.map((child) => ({
          id: child.id,
          slug: child.slug,
          name: child.name,
          parentName: c.name,
        }))
      : [{ id: c.id, slug: c.slug, name: c.name, parentName: null }],
  );
}

/**
 * Category picker with a search box: typing "drill" finds Power tools, "weed whacker" finds
 * Garden & yard. When the title makes it obvious, offers a one-tap suggestion. The owner always
 * chooses; nothing is filled in behind their back.
 */
export function CategoryPicker({
  categories,
  value,
  onChange,
  onBlur,
  title,
  error,
}: {
  categories: Category[] | undefined;
  /** The chosen category's id as a string ('' = none). */
  value: string;
  onChange: (id: string) => void;
  onBlur?: () => void;
  /** The listing title so far, to suggest a category. */
  title: string;
  error?: string;
}) {
  const fieldId = useId();
  const listId = `${fieldId}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const options = useMemo(() => selectableOptions(categories ?? []), [categories]);
  const selected = options.find((o) => String(o.id) === value);
  const results = useMemo(() => searchCategories(query, options), [query, options]);
  const suggestion = useMemo(
    () => (selected || title.trim().length < 4 ? null : guessCategory(title, options)),
    [selected, title, options],
  );

  const choose = (option: Option) => {
    onChange(String(option.id));
    setOpen(false);
    setQuery('');
    onBlur?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      const option = results[active];
      if (option) choose(option);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium">
        Category
      </label>
      <div className="relative">
        <input
          id={fieldId}
          ref={input}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          value={open ? query : (selected?.name ?? '')}
          placeholder={selected ? selected.name : 'Search, e.g. drill, tent, speaker'}
          onFocus={() => {
            setOpen(true);
            setQuery('');
            setActive(0);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setOpen(false);
            setQuery('');
            onBlur?.();
          }}
          className={`block h-11 w-full rounded-lg border bg-white px-3 pr-9 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ink/10 ${error ? 'border-danger' : 'border-ink/25 focus:border-ink'}`}
        />
        <svg
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-subtle"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
        {open && (
          <ul
            id={listId}
            role="listbox"
            className="scrollbar-brand absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-lg border border-line bg-white py-1 shadow-lg dark:bg-surface"
          >
            {results.length === 0 && (
              <li className="px-3 py-2 text-sm text-subtle">
                No match. Try another word, or pick “Other”.
              </li>
            )}
            {results.map((option, index) => (
              <li
                key={option.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={String(option.id) === value}
                // mousedown, not click: runs before the input's blur closes the list.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(option);
                }}
                onMouseEnter={() => setActive(index)}
                className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 ${index === active ? 'bg-surface dark:bg-line' : ''}`}
              >
                <span className={String(option.id) === value ? 'font-semibold' : ''}>
                  {option.name}
                </span>
                {option.parentName && (
                  <span className="shrink-0 text-xs text-subtle">{option.parentName}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {suggestion && !open && (
        <p className="mt-2 text-sm">
          <span className="text-subtle">Suggested from your title: </span>
          <button
            type="button"
            onClick={() => choose(suggestion)}
            className="rounded-full border border-brand-500 px-2.5 py-0.5 font-semibold text-brand-strong hover:bg-brand-50 dark:hover:bg-brand-500/15"
          >
            {suggestion.name}
          </button>
        </p>
      )}
      {error && <FieldError className="mt-1.5">{error}</FieldError>}
    </div>
  );
}
