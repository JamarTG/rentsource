import { useNavigate, useParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ChatIcon } from '@/components/ui/icons';
import { Spinner } from '@/components/ui/Spinner';
import { ChatThread } from '@/features/messages/ChatThread';
import { ConversationList } from '@/features/messages/ConversationList';
import { useConversations } from '@/features/messages/hooks';

export function MessagesPage() {
  const params = useParams();
  const activeId = params.id ? Number(params.id) : null;
  const navigate = useNavigate();
  const { data: conversations, isPending, isError } = useConversations();

  return (
    <Container className="py-4 sm:py-6 lg:h-full">
      <div className="flex h-[calc(100dvh-8.75rem)] min-h-[28rem] overflow-hidden rounded-2xl border border-line bg-white md:h-[calc(100dvh-10.5rem)] lg:h-full">
        <aside
          className={`flex w-full min-h-0 flex-col bg-surface lg:w-[22rem] lg:shrink-0 lg:border-r lg:border-line ${
            activeId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <h1 className="px-4 pb-2 pt-4 text-xl font-bold">Messages</h1>
          <div className="scrollbar-brand min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {isPending && (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            )}
            {isError && (
              <Alert tone="error" className="mx-2">
                Your messages couldn't be loaded.
              </Alert>
            )}
            {conversations?.length === 0 && (
              <div className="px-4 py-10 text-center">
                <p className="font-semibold">No messages yet</p>
                <p className="mt-1 text-sm text-subtle">
                  Message an owner from any listing, and replies show up here.
                </p>
                <ButtonLink to="/" variant="secondary" size="sm" className="mt-4">
                  Browse listings
                </ButtonLink>
              </div>
            )}
            {conversations && conversations.length > 0 && (
              <ConversationList conversations={conversations} activeId={activeId} />
            )}
          </div>
        </aside>

        <section
          className={`min-w-0 flex-1 ${activeId ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}`}
        >
          {activeId ? (
            <ChatThread id={activeId} onBack={() => navigate('/messages')} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center text-subtle">
              <span className="flex size-14 items-center justify-center rounded-full bg-surface text-ink">
                <ChatIcon className="size-7" />
              </span>
              <p className="mt-3 font-semibold text-ink">Your conversations</p>
              <p className="mt-1 max-w-xs text-sm">
                Pick a conversation to read and reply. Everything about a rental stays in one chat.
              </p>
            </div>
          )}
        </section>
      </div>
    </Container>
  );
}
