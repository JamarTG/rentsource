import { NavLink } from 'react-router';
import { useNewRequestCount } from './hooks';

const tab = ({ isActive }: { isActive: boolean }) =>
  `inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm ${
    isActive ? 'border-ink font-semibold text-ink' : 'border-transparent text-subtle hover:text-ink'
  }`;

/** Received / Sent switch at the top of the requests pages. */
export function EnquiryTabs() {
  const newCount = useNewRequestCount();
  return (
    <nav className="mt-6 flex gap-1 border-b border-line" aria-label="Requests">
      <NavLink to="/my/enquiries" end className={tab}>
        Received
        {newCount > 0 && (
          <span className="rounded-full bg-accent-400 px-1.5 text-[0.6875rem] font-bold text-ink">
            {newCount}
          </span>
        )}
      </NavLink>
      <NavLink to="/my/enquiries/sent" className={tab}>
        Sent
      </NavLink>
    </nav>
  );
}
