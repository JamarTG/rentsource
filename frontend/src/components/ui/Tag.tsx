import type { ReactNode } from 'react';

/**
 * Small, non-interactive label (eBay-style): an outlined pill with short lowercase text,
 * where the border and text share the tone's colour. Used for listing status, availability,
 * "New listing", and contact methods. `inverse` is for labels on top of photos.
 */
export type TagTone = 'neutral' | 'positive' | 'attention' | 'critical' | 'inverse';

const tones: Record<Exclude<TagTone, 'inverse'>, string> = {
  neutral: 'border-ink/40 text-ink',
  positive: 'border-brand-700 text-brand-700',
  // Coral outline with dark text: "needs a look" without reading as an error.
  attention: 'border-accent-400 text-ink',
  critical: 'border-danger text-danger',
};

export function Tag({
  tone = 'neutral',
  icon,
  caps = false,
  className = '',
  children,
}: {
  tone?: TagTone;
  icon?: ReactNode;
  caps?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const casing = caps ? 'uppercase tracking-wide font-bold' : 'lowercase font-semibold';
  if (tone === 'inverse') {
    return (
      <span
        className={`inline-flex h-6 items-center gap-1 rounded-full bg-ink/80 px-2.5 text-[0.6875rem] text-white ${casing} ${className}`}
      >
        {icon}
        {children}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex h-5 shrink-0 items-center gap-1 rounded-full border bg-white px-2 text-[0.6875rem] leading-none ${casing} ${tones[tone]} ${className}`}
    >
      {icon}
      {children}
    </span>
  );
}
