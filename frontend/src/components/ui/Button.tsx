import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'xs' | 'sm' | 'md' | 'lg';

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-[transform,box-shadow,background-color,border-color] duration-75 active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0';

const variants: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_3px_0_var(--color-brand-800)] hover:bg-brand-500 active:bg-brand-700 active:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_0_var(--color-brand-800)]',
  secondary:
    'border border-ink/25 bg-white text-ink shadow-[0_3px_0_rgba(15,23,42,0.16)] hover:border-ink/40 hover:bg-surface active:bg-line active:shadow-[0_1px_0_rgba(15,23,42,0.16)]',
  ghost: 'text-ink hover:bg-surface active:bg-line',
  danger:
    'bg-danger text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_3px_0_#7a1610] hover:bg-red-700 active:bg-red-800 active:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_1px_0_#7a1610]',
};

const sizes: Record<Size, string> = {
  xs: 'h-8 px-3.5 text-sm',
  sm: 'h-9 px-4 text-sm',
  md: 'h-10 px-5 text-sm',
  lg: 'h-12 px-7 text-base',
};

export const pressable = 'transition-transform duration-75 active:translate-y-px active:brightness-95';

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
