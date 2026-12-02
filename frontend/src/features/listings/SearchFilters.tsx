import { buttonClasses } from '@/components/ui/Button';
import { useEffect, type ReactNode } from 'react';

/** Slide-in panel used for the filter sidebar on phones and tablets. */
export function FilterDrawer({
  open,
  onClose,
  resultCount,
  title = 'Filters',
  onClear,
  children,
}: {
  open: boolean;
  onClose: () => void;
  resultCount?: number;
  title?: string;
  onClear?: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        className="absolute inset-0 bg-black/40 motion-safe:animate-fade-in"
        aria-label="Close filters"
        onClick={onClose}
      />
      <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-white shadow-xl motion-safe:animate-drawer-in">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1"
            aria-label="Close filters"
          >
            <svg
              className="size-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        <div className="flex items-center gap-3 border-t border-line p-4">
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="h-11 shrink-0 rounded-full px-4 font-semibold text-ink underline-offset-2 hover:underline"
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-full bg-ink font-semibold text-white"
          >
            {resultCount === undefined
              ? 'Show results'
              : `Show ${resultCount.toLocaleString('en-JM')} ${resultCount === 1 ? 'result' : 'results'}`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const button = buttonClasses('secondary', 'md');
  return (
    <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
      <button
        type="button"
        className={button}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <span className="text-sm text-subtle">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        className={button}
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
