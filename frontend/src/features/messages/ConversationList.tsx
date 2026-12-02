import { Link } from 'react-router';
import type { ConversationSummary } from '@rentsource/shared';
import { SearchIcon } from '@/components/ui/icons';
import { chatSubject } from './subject';
import { listTime } from './time';

export function ConversationList({
  conversations,
  activeId,
}: {
  conversations: ConversationSummary[];
  activeId: number | null;
}) {
  return (
    <ul className="space-y-1">
      {conversations.map((c) => {
        const subject = chatSubject(c);
        const active = c.id === activeId;
        const unread = c.unread > 0;
        return (
          <li key={c.id}>
            <Link
              to={`/messages/${c.id}`}
              aria-current={active ? 'page' : undefined}
              className={`flex gap-3 rounded-xl p-2.5 transition-colors ${
                active ? 'bg-white shadow-sm ring-1 ring-line' : 'hover:bg-white/70'
              }`}
            >
              {subject.thumbUrl ? (
                <img
                  src={subject.thumbUrl}
                  alt=""
                  className="size-12 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-white text-subtle">
                  <SearchIcon className="size-5" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`truncate ${unread ? 'font-bold' : 'font-semibold'}`}>
                    {c.otherParty.name}
                  </span>
                  <span
                    className={`shrink-0 text-xs ${unread ? 'font-semibold text-brand-strong' : 'text-subtle'}`}
                  >
                    {listTime(c.lastMessageAt)}
                  </span>
                </span>
                <span className="block truncate text-xs text-subtle">{subject.title}</span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span
                    className={`min-w-0 flex-1 truncate text-sm ${unread ? 'font-semibold text-ink' : 'text-subtle'}`}
                  >
                    {c.lastMessage
                      ? `${c.lastMessage.mine ? 'You: ' : ''}${c.lastMessage.body}`
                      : ''}
                  </span>
                  {unread && (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[0.6875rem] font-bold text-on-fill">
                      {c.unread > 99 ? '99+' : c.unread}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
