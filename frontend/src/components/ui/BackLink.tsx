import { Link } from 'react-router';
import { ChevronLeftIcon } from './icons';

/** "Back to …" navigation at the top of a page. Same pill shape as ghost buttons. */
export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="-ml-3 inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface"
    >
      <ChevronLeftIcon />
      {children}
    </Link>
  );
}
