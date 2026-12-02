import { useState } from 'react';
import { StarIcon } from '@/components/ui/icons';

/** Read-only stars, e.g. 4.5 → four full stars and a half. Gold, like the Featured label. */
export function Stars({
  value,
  className = 'size-4',
  label,
}: {
  value: number;
  className?: string;
  /** Screen-reader text; defaults to "4.5 out of 5 stars". */
  label?: string;
}) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-0.5"
      role="img"
      aria-label={label ?? `${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className={`relative ${className}`}>
            <StarIcon className={`absolute inset-0 size-full text-ink/15`} />
            {fill > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <StarIcon className={`${className} text-gold-500`} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Pick 1–5 stars. Hover previews, and each choice pops like the save heart. */
export function StarInput({
  value,
  onChange,
  disabled = false,
}: {
  value: number;
  onChange: (stars: number) => void;
  disabled?: boolean;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-2">
      <div
        role="radiogroup"
        aria-label="Your rating"
        className="flex"
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            disabled={disabled}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
            className="p-0.5 transition-transform hover:scale-110 active:scale-95"
          >
            <StarIcon
              key={value === n ? `on-${value}` : `off-${n}`}
              className={`size-7 ${n <= shown ? 'text-gold-500' : 'text-ink/15'} ${
                value === n ? 'motion-safe:animate-pop' : ''
              }`}
            />
          </button>
        ))}
      </div>
      <span className="text-sm font-semibold text-subtle">{WORDS[shown]}</span>
    </div>
  );
}
