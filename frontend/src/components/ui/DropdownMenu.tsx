import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function DropdownMenu({
  label,
  align = 'left',
  className = '',
  triggerClassName = '',
  chevron = true,
  openOnHover = false,
  children,
}: {
  label: ReactNode;
  align?: 'left' | 'right';
  className?: string;
  triggerClassName?: string;
  chevron?: boolean;
  openOnHover?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const { pathname, search } = useLocation();
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hoverProps = openOnHover
    ? {
        onMouseEnter: () => {
          clearTimeout(closeTimer.current);
          setOpen(true);
        },
        onMouseLeave: () => {
          closeTimer.current = setTimeout(() => setOpen(false), 150);
        },
      }
    : {};
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`} {...hoverProps}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1 ${triggerClassName}`}
      >
        {label}
        {chevron && <Chevron open={open} />}
      </button>
      {open && (
        <div
          id={panelId}
          className={`absolute top-full z-50 mt-2 min-w-52 max-w-[min(20rem,calc(100vw-2rem))] border border-line bg-white py-1 text-sm shadow-lg motion-safe:animate-menu-in ${
            align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
          }`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/** Top-bar menu triggers: a square highlight on hover and while open (menus are square), never an underline. */
export const menuTriggerClass =
  '-mx-2 px-2 py-1 transition-colors hover:bg-surface aria-expanded:bg-surface';

export const menuItemClass =
  'flex w-full items-center gap-3 px-4 py-2 text-left text-ink transition-colors hover:bg-surface active:bg-line';
