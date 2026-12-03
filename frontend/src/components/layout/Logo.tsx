import { Link } from 'react-router';
import { BRAND } from '@rentsource/shared';
import logoUrl from '@/assets/logo.png';

/**
 * A handshake on a teal shield, in the site's teal (brand) and gold. Imported rather than served
 * from public/, so its URL changes whenever the file does and browsers never show an old copy.
 */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return <img src={logoUrl} alt="" aria-hidden="true" className={`${className} object-contain`} />;
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label={`${BRAND.name} home`}>
      <LogoMark className="size-11 md:size-13" />
      <span className="text-xl font-bold tracking-tight">
        {/* The same gold as the hand in the logo. */}
        <span className="text-gold-500">JA</span>
        <span className="text-brand-strong">Rent</span>
        <span className="text-ink">Source</span>
      </span>
    </Link>
  );
}
