import { ErrorIcon } from './icons';

/** The one way to show a validation message under a field. Same icon as error alerts. */
export function FieldError({
  id,
  children,
  className = '',
}: {
  id?: string;
  children: string;
  className?: string;
}) {
  return (
    <p id={id} className={`flex items-start gap-1.5 text-sm text-danger ${className}`}>
      <ErrorIcon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
