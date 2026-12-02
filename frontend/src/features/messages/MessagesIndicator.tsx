import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { ConversationSummary } from '@rentsource/shared';
import { ChatIcon } from '@/components/ui/icons';
import { api } from '@/lib/api';
import { messageKeys, useUnreadMessages } from './hooks';

interface Toast {
  id: number;
  name: string;
  preview: string;
}

export function MessagesIndicator({ className = '' }: { className?: string }) {
  const { pathname } = useLocation();
  const onMessages = pathname.startsWith('/messages');
  const { count, loaded } = useUnreadMessages(onMessages);
  const queryClient = useQueryClient();
  const previous = useRef<number | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!loaded) return;
    const before = previous.current;
    previous.current = count;
    if (before === null || count <= before || onMessages) return;
    void queryClient
      .fetchQuery({
        queryKey: messageKeys.list,
        queryFn: async () =>
          (await api.get<{ items: ConversationSummary[] }>('/my/conversations')).items,
      })
      .then((list) => {
        const latest = list.find((c) => c.unread > 0 && c.lastMessage && !c.lastMessage.mine);
        if (latest?.lastMessage) {
          setToast({
            id: latest.id,
            name: latest.otherParty.name,
            preview: latest.lastMessage.body,
          });
        }
      });
  }, [count, loaded, onMessages, queryClient]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (onMessages) setToast(null);
  }, [onMessages]);

  return (
    <>
      <Link
        to="/messages"
        className={className}
        aria-label={`Messages${count ? `, ${count} unread` : ''}`}
        title="Messages"
      >
        <ChatIcon className="size-[1.125rem]" />
        {count > 0 && (
          <span
            key={count}
            className="absolute -right-1.5 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-400 px-1 text-[0.625rem] font-bold leading-none text-on-accent motion-safe:animate-pop"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </Link>

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-lg motion-safe:animate-toast-in"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-strong">
            <ChatIcon className="size-5" />
          </span>
          <Link
            to={`/messages/${toast.id}`}
            onClick={() => setToast(null)}
            className="min-w-0 flex-1"
          >
            <span className="block truncate font-semibold">{toast.name}</span>
            <span className="block truncate text-subtle">{toast.preview}</span>
          </Link>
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
