import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'icon' | 'iconLg' | 'xs' | 'sm' | 'md' | 'lg';

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-[transform,filter,background-color,border-color] duration-100 active:translate-y-px active:scale-[0.98] disabled:pointer-events-none disabled:bg-none disabled:bg-surface disabled:text-muted disabled:shadow-none disabled:border-line';

const shine = 'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(15,23,42,0.12)]';

/**
 * Light raised look for white/secondary controls: bright top edge, faint darker bottom edge and
 * a soft drop shadow, so they read as 3D on white. Toned down in dark mode so it doesn't glare.
 */
const raisedShine =
  'shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-1px_0_rgba(15,23,42,0.07),0_1px_3px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.5)]';

/**
 * The raised white surface of secondary buttons, for round controls that aren't `Button`s
 * (photo arrows, the save heart). Add size, shape and position yourself.
 */
export const raisedSurface = `border border-ink/15 bg-linear-to-b from-white to-surface text-ink ${raisedShine}`;

/**
 * The glossy teal fill of primary buttons (gradient, light top edge, darker when pressed).
 * Exported for teal controls that aren't `Button`s, such as the header search button.
 */
export const primaryFill = `bg-linear-to-b from-brand-500 to-brand-600 text-on-fill ${shine} hover:brightness-110 active:from-brand-600 active:to-brand-700 active:brightness-100`;

const variants: Record<Variant, string> = {
  primary: primaryFill,
  secondary: `border border-ink/20 bg-linear-to-b from-white to-surface text-ink ${raisedShine} hover:border-ink/35 active:from-surface active:to-line`,
  ghost: 'text-ink hover:bg-surface active:bg-line',
  danger: `bg-linear-to-b from-red-600 to-red-700 text-on-fill ${shine} hover:brightness-110 active:from-red-700 active:to-red-800 active:brightness-100`,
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
  'transition-[transform,color,background-color,border-color,filter] duration-150 active:translate-y-px active:scale-[0.98] active:brightness-95';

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
