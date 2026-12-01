import type { ReactNode } from 'react';

const widths = {
  wide: 'max-w-screen-2xl',
  default: 'max-w-7xl',
  narrow: 'max-w-4xl',
} as const;

export function Container({
  children,
  size = 'default',
  className = '',
}: {
  children: ReactNode;
  size?: keyof typeof widths;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${widths[size]} ${className}`}>
      {children}
    </div>
  );
}
