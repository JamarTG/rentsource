import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link } from 'react-router';
import {
  formatDayRange,
  MESSAGE_MAX_LENGTH,
  type ChatMessage,
  type ConversationThread,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { ChevronLeftIcon, SendIcon } from '@/components/ui/icons';
import { Spinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { priceParts } from '@/features/listings/format';
import { useSendMessage, useThread } from './hooks';
import { dayLabel, sameDay, timeOfDay } from './time';

const QUICK_REPLIES = {
  owner: [
    "Yes, it's available",
    'Sorry, it is booked then',
    'When do you need it?',
    'Where are you located?',
  ],
  renter: [
    'Is it still available?',
    'Can you deliver?',
    'What dates are free?',
    'Can I pick it up today?',
  ],
};

export function ChatThread({ id, onBack }: { id: number; onBack?: () => void }) {
  const { data, isPending, isError } = useThread(id);

  if (isPending) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="p-6">
        <Alert tone="error">This conversation couldn't be loaded.</Alert>
      </div>
    );
  }
  return <Thread key={id} id={id} thread={data} onBack={onBack} />;
}

function Thread({
  id,
  thread,
  onBack,
}: {
  id: number;
  thread: ConversationThread;
  onBack?: () => void;
}) {
  const { conversation, messages, otherLastReadAt } = thread;
  const send = useSendMessage(id);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const lastId = messages.at(-1)?.id;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [lastId, messages.length]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const sendBody = (body: string) => {
    stickToBottom.current = true;
    send.mutate(body);
  };

  const lastMine = [...messages].reverse().find((m) => m.mine && m.id > 0);
  const seen =
    lastMine && otherLastReadAt && new Date(otherLastReadAt) >= new Date(lastMine.createdAt);
  const price = priceParts(conversation.listing.priceCents, conversation.listing.pricePeriod);
  const showQuickReplies = messages.filter((m) => m.mine).length < 2;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-3 py-3 sm:px-5">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="-ml-1 rounded-full p-2 hover:bg-surface lg:hidden"
          >
            <ChevronLeftIcon className="size-5" />
          </button>
        )}
        <Link to={`/listings/${conversation.listing.slug}`} className="shrink-0">
          {conversation.listing.thumbUrl ? (
            <img
              src={conversation.listing.thumbUrl}
              alt=""
              className="size-11 rounded-lg object-cover"
            />
          ) : (
            <span className="block size-11 rounded-lg bg-surface" />
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{conversation.otherParty.name}</p>
          <p className="truncate text-sm text-subtle">
            {conversation.listing.title} · {price.amount} {price.period}
          </p>
        </div>
        <span className="hidden shrink-0 sm:block">
          <ButtonLink to={`/listings/${conversation.listing.slug}`} variant="secondary" size="sm">
            View listing
          </ButtonLink>
        </span>
      </header>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="scrollbar-brand min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5"
      >
        {!conversation.listing.live && (
          <p className="mb-4 text-center text-xs text-subtle">
            This listing isn't showing to renters right now.
          </p>
        )}
        <ol className="space-y-1">
          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const next = messages[index + 1];
            const newDay = !previous || !sameDay(previous.createdAt, message.createdAt);
            const groupEnd =
              !next ||
              next.mine !== message.mine ||
              !sameDay(next.createdAt, message.createdAt) ||
              new Date(next.createdAt).getTime() - new Date(message.createdAt).getTime() >
                5 * 60 * 1000;
            return (
              <li key={message.id}>
                {newDay && (
                  <p className="my-4 text-center text-xs font-semibold text-subtle">
                    {dayLabel(message.createdAt)}
                  </p>
                )}
                <Bubble message={message} showTime={groupEnd} />
                {message.id === lastMine?.id && seen && (
                  <p className="mt-0.5 text-right text-xs text-subtle">Seen</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {send.error && (
        <div className="px-3 sm:px-5">
          <Alert tone="error" className="mb-2">
            {send.error.message}
          </Alert>
        </div>
      )}
      {conversation.otherParty.available ? (
        <div className="border-t border-line px-3 pb-3 pt-2 sm:px-5">
          {showQuickReplies && (
            <div className="scrollbar-brand -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
              {QUICK_REPLIES[conversation.role].map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => sendBody(reply)}
                  className="h-8 shrink-0 rounded-full border border-ink/40 bg-white px-3 text-sm font-medium hover:border-ink hover:bg-surface"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}
          <Composer onSend={sendBody} />
        </div>
      ) : (
        <p className="border-t border-line px-5 py-4 text-center text-sm text-subtle">
          This person is no longer available on RentSource.
        </p>
      )}
    </div>
  );
}

function Bubble({ message, showTime }: { message: ChatMessage; showTime: boolean }) {
  const pending = message.id < 0;
  return (
    <div className={`flex flex-col ${message.mine ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[0.9375rem] leading-snug sm:max-w-[70%] ${
          message.mine
            ? 'rounded-br-md bg-brand-600 text-white'
            : 'rounded-bl-md bg-surface text-ink'
        } ${pending ? 'opacity-60' : ''}`}
      >
        {message.kind === 'request' && message.request && (
          <span
            className={`mb-1.5 flex flex-wrap items-center gap-2 border-b pb-1.5 text-sm ${
              message.mine ? 'border-white/25' : 'border-line'
            }`}
          >
            <Tag tone={message.mine ? 'inverse' : 'positive'}>Rental request</Tag>
            <span className="font-semibold">
              Needed {formatDayRange(message.request.startDate, message.request.endDate)}
            </span>
          </span>
        )}
        {message.body}
      </div>
      {showTime && (
        <span className="mb-2 mt-0.5 px-1 text-[0.6875rem] text-subtle">
          {pending ? 'Sending…' : timeOfDay(message.createdAt)}
        </span>
      )}
    </div>
  );
}

function Composer({ onSend }: { onSend: (body: string) => void }) {
  const [text, setText] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    el.style.overflowY = el.scrollHeight > 140 ? 'auto' : 'hidden';
  }, [text]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const body = text.trim();
    if (!body) return;
    onSend(body);
    setText('');
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="flex items-end gap-2">
      <label htmlFor="chat-input" className="sr-only">
        Message
      </label>
      <textarea
        id="chat-input"
        ref={input}
        rows={1}
        value={text}
        maxLength={MESSAGE_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Write a message…"
        className="max-h-36 min-h-11 flex-1 resize-none overflow-hidden rounded-3xl border border-ink/40 bg-white px-4 py-2.5 text-base leading-snug focus:border-ink focus:outline-none"
      />
      <button
        type="submit"
        disabled={!text.trim()}
        aria-label="Send"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:bg-ink/15 disabled:text-ink/40"
      >
        <SendIcon className="size-5" />
      </button>
    </form>
  );
}
