import { Link } from 'react-router';
import { BRAND } from '@rentsource/shared';

/**
 * Two arrows in a loop around a dot: an item going out and coming back, i.e. renting.
 * Same artwork as public/favicon.svg.
 */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <g
        fill="none"
        stroke="#0F172A"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8.6 14.2A7.6 7.6 0 0 1 22.4 11.2" />
        <path d="M22.9 6.9 22.6 11.4 18.2 10.6" />
        <path d="M23.4 17.8A7.6 7.6 0 0 1 9.6 20.8" />
        <path d="M9.1 25.1 9.4 20.6 13.8 21.4" />
      </g>
      <circle cx="16" cy="16" r="2.6" fill="#F6D36B" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label={`${BRAND.name} home`}>
      <LogoMark />
      <span className="text-xl font-bold tracking-tight">
        <span className="text-brand-strong">Rent</span>
        <span className="text-ink">Source</span>
      </span>
    </Link>
  );
}
