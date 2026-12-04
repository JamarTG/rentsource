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
  formatDate,
  formatJMD,
  ACCEPTED_PHOTO_TYPES,
  MAX_PHOTO_BYTES,
  MESSAGE_DELETED_TEXT,
  MESSAGE_MAX_LENGTH,
  UNSEND_WINDOW_MS,
  type ChatMessage,
  type ConversationSummary,
  type ConversationThread,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import {
  CalendarIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageIcon,
  SearchIcon,
  SendIcon,
  ShieldIcon,
} from '@/components/ui/icons';
import { LogoMark } from '@/components/layout/Logo';
import { Spinner } from '@/components/ui/Spinner';
import { ReportConversation } from '@/features/reports/ReportConversation';
import { priceParts } from '@/features/listings/format';
import { chatSubject } from './subject';
import { ApiError } from '@/lib/api';
import { useSendMessage, useSendPhoto, useThread, useUnsendMessage } from './hooks';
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
  const { data, isPending, isError, error } = useThread(id);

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
        <Alert tone="error">
          {error instanceof ApiError && error.status === 404
            ? "This chat isn't available. It may belong to another account, or it was deleted."
            : "This conversation couldn't be loaded."}
        </Alert>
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
  const sendPhoto = useSendPhoto(id);
  const unsend = useUnsendMessage(id);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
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
  const subject = chatSubject(conversation);
  // Quick replies are about renting; staff chats don't get them.
  const showQuickReplies = !conversation.staff && messages.filter((m) => m.mine).length < 2;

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
        {subject.official ? (
          <LogoMark className="size-11 shrink-0" />
        ) : conversation.staff ? (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ink text-white">
            <ShieldIcon className="size-5" />
          </span>
        ) : (
          <Initials name={conversation.otherParty.name} />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold">
            <span className="truncate">{conversation.otherParty.name}</span>
            {subject.official && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-strong">
                <ShieldIcon className="size-4" />
                official
              </span>
            )}
            {conversation.otherParty.verifiedBusiness && (
              <span
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-strong"
                title={conversation.otherParty.verifiedBusiness}
              >
                <CheckCircleIcon className="size-4" />
                Verified business
              </span>
            )}
          </p>
          <p className="truncate text-sm text-subtle">
            {conversation.staff ? subject.detail : personDetail(conversation)}
          </p>
        </div>
        {conversation.staff && subject.href && (
          <span className="hidden shrink-0 sm:block">
            <ButtonLink to={subject.href} variant="secondary" size="sm">
              {subject.linkLabel}
            </ButtonLink>
          </span>
        )}
        {!conversation.staff && (
          <ReportConversation
            conversationId={conversation.id}
            otherName={conversation.otherParty.name}
          />
        )}
      </header>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="scrollbar-brand min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5"
      >
        {subject.notice &&
          (subject.official ? (
            <p className="mx-auto mb-4 flex max-w-md items-start gap-2 rounded-xl bg-brand-50 px-3.5 py-2.5 text-xs text-ink">
              <ShieldIcon className="mt-px size-4 shrink-0 text-brand-strong" />
              <span>{subject.notice}</span>
            </p>
          ) : (
            <p className="mb-4 text-center text-xs text-subtle">{subject.notice}</p>
          ))}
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
                {message.kind === 'request' && message.request && (
                  <RequestEvent message={message} conversation={conversation} />
                )}
                {index === 0 && !conversation.staff && (
                  <Attachment conversation={conversation} mine={message.mine} />
                )}
                <Bubble
                  message={message}
                  showTime={groupEnd}
                  official={subject.official && !message.mine}
                  onUnsend={
                    canUnsend(message)
                      ? () => {
                          const seenIt =
                            otherLastReadAt &&
                            new Date(otherLastReadAt) >= new Date(message.createdAt);
                          const question = seenIt
                            ? `${conversation.otherParty.name} has already seen this message. Unsend it anyway?`
                            : 'Unsend this message? They’ll see “Message deleted”.';
                          if (window.confirm(question)) unsend.mutate(message.id);
                        }
                      : undefined
                  }
                />
                {message.id === lastMine?.id && seen && (
                  <p className="mt-0.5 text-right text-xs text-subtle">Seen</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {(send.error || sendPhoto.error || unsend.error || photoProblem) && (
        <div className="px-3 sm:px-5">
          <Alert tone="error" className="mb-2">
            {photoProblem ?? (send.error ?? sendPhoto.error ?? unsend.error)!.message}
          </Alert>
        </div>
      )}
      {sendPhoto.isPending && (
        <p className="flex items-center justify-end gap-2 px-5 pb-1 text-xs text-subtle">
          <Spinner className="size-3.5" /> Sending photo…
        </p>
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
                  className="h-8 shrink-0 rounded-full border border-ink/25 bg-white px-3 text-sm font-medium text-ink/75 hover:border-ink/40 hover:text-ink"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}
          <Composer
            onSend={sendBody}
            onPhoto={(file, caption) => {
              setPhotoProblem(null);
              sendPhoto.mutate({ file, caption });
            }}
            onPhotoProblem={setPhotoProblem}
            sendingPhoto={sendPhoto.isPending}
          />
        </div>
      ) : (
        <p className="border-t border-line px-5 py-4 text-center text-sm text-subtle">
          This person is no longer available on RentSource.
        </p>
      )}
    </div>
  );
}

/** Who the other person is in this chat: "Owner · member since 3 Mar 2025". */
function personDetail(conversation: ConversationSummary): string {
  const role = conversation.role === 'owner' ? 'Renter' : 'Owner';
  const since = conversation.otherParty.memberSince;
  return since ? `${role} · member since ${formatDate(since)}` : role;
}

function Initials({ name }: { name: string }) {
  const letters = name
    .replace(/\./g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  return (
    <span
      aria-hidden="true"
      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-strong"
    >
      {letters || '?'}
    </span>
  );
}

/**
 * The listing or Wanted post the chat was started from, attached above the first message on
 * the sender's side.
 */
function Attachment({ conversation, mine }: { conversation: ConversationSummary; mine: boolean }) {
  const subject = chatSubject(conversation);
  if (!subject.href) return null;
  const listing = conversation.listing;
  const price = listing ? priceParts(listing.priceCents, listing.pricePeriod) : null;
  return (
    <div className={`mb-1 flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <Link
        to={subject.href}
        className="flex max-w-[85%] items-center gap-2.5 rounded-2xl bg-surface p-1.5 pr-2 hover:bg-line/60 sm:max-w-[70%]"
      >
        {subject.thumbUrl ? (
          <img src={subject.thumbUrl} alt="" className="size-11 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-subtle">
            <SearchIcon className="size-5" />
          </span>
        )}
        <span className="min-w-0 text-sm">
          <span className="block truncate font-semibold">{subject.title}</span>
          <span className="block truncate text-subtle">
            {price ? `${price.amount} ${price.period}` : subject.linkLabel}
          </span>
        </span>
        <ChevronRightIcon className="size-4 shrink-0 text-subtle" />
      </Link>
    </div>
  );
}

const shortDay = new Intl.DateTimeFormat('en-JM', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
/** "Sat 6 Dec" for a YYYY-MM-DD date (read as a calendar day, not a moment in time). */
const dayName = (day: string) => shortDay.format(new Date(`${day}T00:00:00Z`)).replace(',', '');

/**
 * A rental request is an event in the conversation, not just a message: one line across the
 * chat (like the day dividers) with the dates, how many days and a rough total. The text that
 * came with it follows as a normal bubble.
 */
function RequestEvent({
  message,
  conversation,
}: {
  message: ChatMessage;
  conversation: ConversationThread['conversation'];
}) {
  const { startDate, endDate } = message.request!;
  const days = endDate
    ? Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1
    : 1;
  const listing = conversation.listing;
  const estimate =
    listing && listing.pricePeriod === 'day' ? formatJMD(listing.priceCents * days) : null;
  const who = message.mine ? 'You' : conversation.otherParty.name.split(' ')[0];

  const dates =
    endDate && endDate !== startDate
      ? `${dayName(startDate)} → ${dayName(endDate)}`
      : dayName(startDate);

  return (
    <div
      className={`my-3 flex items-center gap-3 motion-safe:animate-message-in ${
        message.id < 0 ? 'opacity-60' : ''
      }`}
    >
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      <p className="flex min-w-0 max-w-[85%] items-center gap-1.5 text-xs text-subtle">
        <CalendarIcon className="size-4 shrink-0 text-brand-strong" />
        <span className="min-w-0">
          {who} requested <strong className="font-semibold text-ink">{dates}</strong>
          {' · '}
          {days} {days === 1 ? 'day' : 'days'}
          {estimate && ` · about ${estimate}`}
          {' · '}
          {timeOfDay(message.createdAt)}
        </span>
      </p>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );
}

/** Your own text or photo, sent in the last 15 minutes and not already unsent. */
function canUnsend(message: ChatMessage): boolean {
  return (
    message.mine &&
    message.id > 0 &&
    !message.deleted &&
    message.kind !== 'request' &&
    Date.now() - new Date(message.createdAt).getTime() < UNSEND_WINDOW_MS
  );
}

function Bubble({
  message,
  showTime,
  official = false,
  onUnsend,
}: {
  message: ChatMessage;
  showTime: boolean;
  /** From the RentSource team, as the user sees it: tinted, outlined, with the logo. */
  official?: boolean;
  onUnsend?: () => void;
}) {
  const pending = message.id < 0;
  if (message.deleted) {
    return (
      <div className={`flex flex-col ${message.mine ? 'items-end' : 'items-start'}`}>
        <div className="rounded-2xl px-3.5 py-2 text-sm italic text-subtle ring-1 ring-line">
          {MESSAGE_DELETED_TEXT}
        </div>
        {showTime && (
          <span className="mb-2 mt-0.5 px-1 text-[0.6875rem] text-subtle">
            {timeOfDay(message.createdAt)}
          </span>
        )}
      </div>
    );
  }
  return (
    <div
      className={`flex flex-col motion-safe:animate-message-in ${message.mine ? 'items-end' : 'items-start'}`}
    >
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[0.9375rem] leading-snug sm:max-w-[70%] ${
          message.mine
            ? 'rounded-br-md bg-brand-600 text-on-fill'
            : official
              ? 'rounded-bl-md bg-brand-50 text-ink ring-1 ring-brand-strong/30'
              : 'rounded-bl-md bg-surface text-ink'
        } ${pending ? 'opacity-60' : ''}`}
      >
        {message.photo && (
          <a
            href={message.photo.url}
            target="_blank"
            rel="noreferrer"
            className={`-mx-2 -mt-1 block overflow-hidden rounded-xl ${message.body ? 'mb-1.5' : '-mb-1'}`}
          >
            <img
              src={message.photo.url}
              alt={message.body || 'Photo'}
              width={message.photo.width}
              height={message.photo.height}
              loading="lazy"
              className="max-h-80 w-auto max-w-full bg-line object-contain"
            />
          </a>
        )}
        {message.body}
      </div>
      {showTime && (
        <span className="mb-2 mt-0.5 px-1 text-[0.6875rem] text-subtle">
          {pending ? 'Sending…' : timeOfDay(message.createdAt)}
        </span>
      )}
      {onUnsend && (
        <button
          type="button"
          onClick={onUnsend}
          className="mb-1 px-1 text-[0.6875rem] font-semibold text-subtle underline-offset-2 hover:text-ink hover:underline"
        >
          Unsend
        </button>
      )}
    </div>
  );
}

function Composer({
  onSend,
  onPhoto,
  onPhotoProblem,
  sendingPhoto,
}: {
  onSend: (body: string) => void;
  /** A chosen photo; whatever is typed goes with it as a caption. */
  onPhoto: (file: File, caption: string) => void;
  onPhotoProblem: (message: string | null) => void;
  sendingPhoto: boolean;
}) {
  const [text, setText] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const choosePhoto = (file: File | undefined) => {
    if (!file) return;
    if (!(ACCEPTED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
      onPhotoProblem('Send a JPEG, PNG or WebP photo.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      onPhotoProblem(`Photos must be ${MAX_PHOTO_BYTES / 1024 / 1024} MB or smaller.`);
      return;
    }
    onPhoto(file, text.trim());
    setText('');
  };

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
      <input
        ref={picker}
        type="file"
        accept={ACCEPTED_PHOTO_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          choosePhoto(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        disabled={sendingPhoto}
        aria-label="Send a photo"
        title="Send a photo (anything you type goes with it)"
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface hover:text-ink disabled:opacity-50"
      >
        <ImageIcon className="size-5" />
      </button>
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
        className="max-h-36 min-h-11 flex-1 resize-none overflow-hidden rounded-3xl border border-ink/25 bg-white px-4 py-2.5 text-base leading-snug focus:border-ink focus:outline-none"
      />
      <button
        type="submit"
        disabled={!text.trim()}
        aria-label="Send"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-on-fill transition-colors hover:bg-brand-700 disabled:bg-ink/15 disabled:text-ink/40"
      >
        <SendIcon className="size-5" />
      </button>
    </form>
  );
}
