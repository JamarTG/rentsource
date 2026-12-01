import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'icon' | 'iconLg' | 'xs' | 'sm' | 'md' | 'lg';

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-[transform,filter,background-color,border-color] duration-100 active:translate-y-px active:scale-[0.98] disabled:pointer-events-none disabled:bg-none disabled:bg-surface disabled:text-muted disabled:shadow-none disabled:border-line';

const shine = 'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(15,23,42,0.12)]';

const variants: Record<Variant, string> = {
  primary: `bg-linear-to-b from-brand-500 to-brand-600 text-white ${shine} hover:brightness-110 active:from-brand-600 active:to-brand-700 active:brightness-100`,
  secondary: `border border-ink/25 bg-linear-to-b from-white to-surface text-ink ${shine} hover:border-ink/35 active:from-surface active:to-line`,
  ghost: 'text-ink hover:bg-surface active:bg-line',
  danger: `bg-linear-to-b from-red-600 to-danger text-white ${shine} hover:brightness-110 active:from-danger active:to-red-800 active:brightness-100`,
};

const sizes: Record<Size, string> = {
  icon: 'size-8 shrink-0 [&>svg]:shrink-0',
  iconLg: 'size-10 shrink-0 [&>svg]:shrink-0',
  xs: 'h-8 px-3.5 text-sm',
  sm: 'h-9 px-4 text-sm',
  md: 'h-10 px-5 text-sm',
  lg: 'h-12 px-7 text-base',
};

export const pressable =
  'transition-transform duration-100 active:translate-y-px active:scale-[0.98] active:brightness-95';

export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', extra = '') {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  variant,
  size,
  loading,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  size?: Size;
}

export function ButtonLink({ variant, size, className = '', ...rest }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...rest} />;
}
