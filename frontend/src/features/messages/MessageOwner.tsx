import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { MESSAGE_MAX_LENGTH } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink, pressable } from '@/components/ui/Button';
import { ChatIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { VerifyEmailNote } from '@/features/auth/VerifyEmailNote';
import { useListingConversation, useStartConversation } from './hooks';

const SUGGESTIONS = ['Is this still available?', 'Can you deliver?', 'What dates are free?'];

export function MessageOwner({ slug, ownerName }: { slug: string; ownerName: string }) {
  const { data: user } = useCurrentUser();
  const existing = useListingConversation(slug, Boolean(user));
  const start = useStartConversation(slug);
  const navigate = useNavigate();
  const [text, setText] = useState('Hi! Is this still available?');

  if (!user || existing.isPending) return null;

  if (existing.data) {
    return (
      <div className="mt-5 border-t border-line pt-5">
        <ButtonLink to={`/messages/${existing.data}`} size="lg" className="w-full">
          <ChatIcon className="size-5 shrink-0" />
          <span className="min-w-0 truncate">Open your chat with {ownerName}</span>
        </ButtonLink>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="mt-5">
        <VerifyEmailNote action="message" />
      </div>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    start.mutate(body, { onSuccess: ({ id }) => navigate(`/messages/${id}`) });
  };

  return (
    <form onSubmit={submit} className="mt-5 border-t border-line pt-5">
      <h2 className="truncate text-base font-bold" title={`Message ${ownerName}`}>
        Message {ownerName}
      </h2>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setText(s)}
            className={`h-7 rounded-full border border-ink/25 bg-white px-2.5 text-xs font-medium text-ink/75 hover:border-ink/40 hover:text-ink ${pressable}`}
          >
            {s}
          </button>
        ))}
      </div>
      <label htmlFor="message-owner" className="sr-only">
        Message
      </label>
      <textarea
        id="message-owner"
        rows={3}
        maxLength={MESSAGE_MAX_LENGTH}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="mt-3 block w-full resize-none rounded-xl border border-ink/25 bg-white px-3 py-2.5 focus:border-ink focus:outline-none"
      />
      {start.error && (
        <Alert tone="error" className="mt-2">
          {start.error.message}
        </Alert>
      )}
      <Button
        type="submit"
        size="lg"
        className="mt-3 w-full"
        loading={start.isPending}
        disabled={!text.trim()}
      >
        <ChatIcon className="size-5" />
        Send message
      </Button>
    </form>
  );
}
