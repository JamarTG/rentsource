import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { FieldError } from './FieldError';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  adornment?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

const inputClasses =
  'block h-11 w-full rounded-lg border bg-white px-3 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ink/10 aria-[invalid=true]:border-danger';

export function TextField({
  label,
  error,
  hint,
  id,
  className = '',
  type = 'text',
  adornment,
  ref,
  ...rest
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy =
    [hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(' ') || undefined;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        {adornment && (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 border-r border-ink/15 pl-3 pr-2.5 text-base text-subtle">
            {adornment}
          </span>
        )}
        <input
          id={inputId}
          ref={ref}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${inputClasses} ${error ? 'border-danger' : 'border-ink/25 focus:border-ink'} ${isPassword ? 'pr-16' : ''} ${adornment ? 'pl-[5.25rem]' : ''}`}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            className="absolute inset-y-0 right-0 px-3 text-sm font-medium text-ink underline-offset-2 hover:underline"
            aria-label={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-subtle">
          {hint}
        </p>
      )}
      {error && (
        <FieldError id={`${inputId}-error`} className="mt-1.5">
          {error}
        </FieldError>
      )}
    </div>
  );
}
