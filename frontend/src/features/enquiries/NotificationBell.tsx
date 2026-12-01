import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatDayRange, formatRelativeDays } from '@rentsource/shared';
import { navActionClass } from '@/components/layout/navAction';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { BellIcon } from '@/components/ui/icons';
import { useNewRequestSummary, useReceivedEnquiries } from './hooks';

export function NotificationBell() {
  const { count, loaded } = useNewRequestSummary();
  const { data: requests, refetch } = useReceivedEnquiries();
  const [toast, setToast] = useState<string | null>(null);
  const previous = useRef<number | null>(null);

  useEffect(() => {
    if (!loaded) return;
    if (previous.current !== null && count > previous.current) {
      const added = count - previous.current;
      setToast(
        added === 1 ? 'You have a new rental request.' : `You have ${added} new rental requests.`,
      );
    }
    previous.current = count;
    void refetch();
  }, [count, loaded, refetch]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  const latest = (requests ?? []).slice(0, 5);

  return (
    <>
      <DropdownMenu
        align="right"
        label={
          <span
            className={navActionClass}
            aria-label={`Notifications${count ? `, ${count} new` : ''}`}
          >
            <span className="relative">
              <BellIcon className="size-6" />
              {count > 0 && (
                <span className="absolute -right-2 -top-1.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-400 px-1 text-[0.6875rem] font-bold leading-none text-ink">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </span>
            <span className="lowercase">Alerts</span>
          </span>
        }
        className="flex"
        triggerClassName="hover:no-underline"
        chevron={false}
      >
        {() => (
          <div className="w-80">
            <p className="px-3 pb-2 pt-1 font-semibold">Notifications</p>
            {latest.length === 0 ? (
              <p className="px-3 pb-3 text-subtle">No requests yet.</p>
            ) : (
              <ul>
                {latest.map((r) => (
                  <li key={r.id}>
                    <Link
                      to="/my/enquiries"
                      className="flex gap-3 px-4 py-2 hover:bg-surface active:bg-line"
                    >
                      {r.listing.thumbUrl ? (
                        <img
                          src={r.listing.thumbUrl}
                          alt=""
                          className="size-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="size-10 shrink-0 rounded-lg bg-surface" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate">
                          <strong>{r.renter.name}</strong> wants to rent{' '}
                          <strong>{r.listing.title}</strong>
                        </span>
                        <span className="block text-xs text-subtle">
                          {formatDayRange(r.startDate, r.endDate)} ·{' '}
                          {formatRelativeDays(r.createdAt)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/my/enquiries"
              className="mt-1 block border-t border-line px-3 pb-1 pt-2 text-center font-semibold hover:underline"
            >
              See all requests
            </Link>
          </div>
        )}
      </DropdownMenu>

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-lg"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface">
            <BellIcon />
          </span>
          <span className="min-w-0 flex-1">
            {toast}{' '}
            <Link
              to="/my/enquiries"
              className="font-semibold underline"
              onClick={() => setToast(null)}
            >
              View
            </Link>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="text-subtle hover:text-ink"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
