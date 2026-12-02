import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { formatDate, formatRelativeDays, MESSAGE_MAX_LENGTH } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { BackLink } from '@/components/ui/BackLink';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Container } from '@/components/ui/Container';
import { ChatIcon } from '@/components/ui/icons';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { VerifyEmailNote } from '@/features/auth/VerifyEmailNote';
import { useCurrentUser } from '@/features/auth/hooks';
import { wantedBudget, wantedWhen } from '@/features/wanted/format';
import {
  useCloseWanted,
  useRemoveWanted,
  useReplyToWanted,
  useWantedConversation,
  useWantedPost,
} from '@/features/wanted/hooks';

export function WantedDetailPage() {
  const id = Number(useParams().id);
  const { data: post, isPending, isError } = useWantedPost(id);
  const { data: user } = useCurrentUser();

  if (isPending) return <PageSpinner />;
  if (isError || !post) {
    return (
      <Container className="py-10">
        <Alert tone="error">This post isn't available.</Alert>
      </Container>
    );
  }

  const budget = wantedBudget(post);
  const when = wantedWhen(post);
  const closed = post.status !== 'open';

  return (
    <Container className="py-8 sm:py-10">
      <BackLink to="/wanted">Wanted</BackLink>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1.5">
            <Tag>{post.category.name}</Tag>
            {closed && <Tag tone="critical">Closed</Tag>}
          </div>
          <h1 className="mt-2 text-2xl font-bold">{post.title}</h1>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-subtle">Budget</dt>
              <dd className="font-semibold">{budget ?? 'Open to offers'}</dd>
            </div>
            <div>
              <dt className="text-subtle">When</dt>
              <dd className="font-semibold">{when ?? 'Flexible'}</dd>
            </div>
            <div>
              <dt className="text-subtle">Where</dt>
              <dd className="font-semibold">{post.parish.name}</dd>
            </div>
          </dl>
          <p className="mt-6 whitespace-pre-line">{post.description}</p>
          <p className="mt-6 text-sm text-subtle">
            {post.poster.name} · posted {formatRelativeDays(post.createdAt)}
          </p>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl bg-surface p-5">
            {user?.role === 'admin' && !post.viewerIsPoster ? (
              <AdminRemove id={post.id} title={post.title} />
            ) : post.viewerIsPoster ? (
              <PosterPanel
                id={post.id}
                replies={post.replyCount}
                closed={closed}
                expiresAt={post.expiresAt}
              />
            ) : (
              <ReplyPanel id={post.id} name={post.poster.name} />
            )}
          </div>
        </aside>
      </div>
    </Container>
  );
}

function PosterPanel({
  id,
  replies,
  closed,
  expiresAt,
}: {
  id: number;
  replies: number;
  closed: boolean;
  expiresAt: string;
}) {
  const close = useCloseWanted(id);
  return (
    <>
      <p className="text-2xl font-bold">
        {replies} {replies === 1 ? 'reply' : 'replies'}
      </p>
      <p className="text-sm text-subtle">
        {closed ? 'Closed' : `Open until ${formatDate(expiresAt)}`}
      </p>
      <ButtonLink to="/messages" className="mt-4 w-full" size="lg">
        <ChatIcon className="size-5" />
        Messages
      </ButtonLink>
      {!closed && (
        <Button
          variant="ghost"
          className="mt-2 w-full"
          loading={close.isPending}
          onClick={() => close.mutate()}
        >
          Close post
        </Button>
      )}
    </>
  );
}

function ReplyPanel({ id, name }: { id: number; name: string }) {
  const { data: user } = useCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();
  const existing = useWantedConversation(id, Boolean(user));
  const reply = useReplyToWanted(id);
  const [text, setText] = useState('Hi! I have one you can rent.');

  if (!user) {
    return (
      <ButtonLink
        to={`/login?next=${encodeURIComponent(location.pathname)}`}
        size="lg"
        className="w-full"
      >
        Sign in to reply
      </ButtonLink>
    );
  }
  if (existing.isPending) return null;
  if (existing.data) {
    return (
      <ButtonLink to={`/messages/${existing.data}`} size="lg" className="w-full">
        <ChatIcon className="size-5" />
        Open chat
      </ButtonLink>
    );
  }
  if (!user.emailVerified) return <VerifyEmailNote action="reply" />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (body) reply.mutate(body, { onSuccess: ({ id: chat }) => navigate(`/messages/${chat}`) });
  };

  return (
    <form onSubmit={submit}>
      <h2 className="font-bold">Reply to {name}</h2>
      <label htmlFor="wanted-reply" className="sr-only">
        Message
      </label>
      <textarea
        id="wanted-reply"
        rows={3}
        maxLength={MESSAGE_MAX_LENGTH}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="mt-3 block w-full resize-none rounded-xl border border-ink/25 bg-white px-3 py-2.5 focus:border-ink focus:outline-none"
      />
      {reply.error && (
        <Alert tone="error" className="mt-2">
          {reply.error.message}
        </Alert>
      )}
      <Button
        type="submit"
        size="lg"
        className="mt-3 w-full"
        loading={reply.isPending}
        disabled={!text.trim()}
      >
        <ChatIcon className="size-5" />
        Send
      </Button>
    </form>
  );
}

/** Staff view: no reply box, just the option to take the post down. */
function AdminRemove({ id, title }: { id: number; title: string }) {
  const remove = useRemoveWanted(id);
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <h2 className="font-bold">Moderation</h2>
      <p className="mt-1 text-sm text-subtle">Take this post down if it breaks the rules.</p>
      <Button variant="danger" className="mt-4 w-full" onClick={() => setConfirming(true)}>
        Remove post
      </Button>
      <ConfirmDialog
        open={confirming}
        title={`Remove "${title}"?`}
        confirmLabel="Remove post"
        tone="danger"
        loading={remove.isPending}
        error={remove.error?.message}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => navigate('/wanted') })}
      >
        It will be hidden from everyone straight away.
      </ConfirmDialog>
    </>
  );
}
