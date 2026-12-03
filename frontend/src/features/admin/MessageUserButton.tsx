import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ChatIcon } from '@/components/ui/icons';
import { useMessageUser, useStaffConversation } from './hooks';

/**
 * "Message" on a user's admin page. The user sees it from the "JARentSource team", never the
 * admin's own name. Opens the existing chat if there is one.
 */
export function MessageUserButton({
  user,
}: {
  user: { id: number; fullName: string; status: string; role: string };
}) {
  const existing = useStaffConversation(user.id);
  const send = useMessageUser(user.id);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (user.role === 'admin' || user.status !== 'active') return null;

  if (existing.data) {
    return (
      <ButtonLink to={`/messages/${existing.data}`} variant="secondary">
        <ChatIcon className="size-4" />
        Open chat
      </ButtonLink>
    );
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={existing.isPending}>
        <ChatIcon className="size-4" />
        Message
      </Button>
      <ConfirmDialog
        open={open}
        title={`Message ${user.fullName}`}
        confirmLabel="Send"
        reasonLabel="Message"
        minReasonLength={1}
        loading={send.isPending}
        error={send.error?.message}
        onClose={() => {
          setOpen(false);
          send.reset();
        }}
        onConfirm={(body) =>
          send.mutate(body, { onSuccess: (chatId) => navigate(`/messages/${chatId}`) })
        }
      >
        They'll see it from the <strong className="text-ink">JARentSource team</strong>, marked as
        official, and get an email if they don't read it within a few minutes.
      </ConfirmDialog>
    </>
  );
}
