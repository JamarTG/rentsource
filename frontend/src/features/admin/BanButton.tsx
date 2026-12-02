import { useState } from 'react';
import type { AdminUserSummary } from '@rentsource/shared';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useBanUser, useUnbanUser } from './hooks';

export function BanButton({
  user,
  size = 'sm',
}: {
  user: Pick<AdminUserSummary, 'id' | 'fullName' | 'status' | 'role'>;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const ban = useBanUser();
  const unban = useUnbanUser();
  if (user.role === 'admin' || user.status === 'deleted') return null;

  const banned = user.status === 'suspended';
  const mutation = banned ? unban : ban;
  const close = () => {
    setOpen(false);
    ban.reset();
    unban.reset();
  };

  return (
    <>
      <Button
        variant={banned ? 'secondary' : 'ghost'}
        size={size}
        className={banned ? '' : '!text-danger'}
        onClick={() => setOpen(true)}
      >
        {banned ? 'Unban' : 'Ban'}
      </Button>
      <ConfirmDialog
        open={open}
        title={banned ? `Unban ${user.fullName}?` : `Ban ${user.fullName}?`}
        confirmLabel={banned ? 'Yes, unban' : 'Yes, ban'}
        tone={banned ? 'primary' : 'danger'}
        reasonLabel={banned ? undefined : 'Reason (only admins see this)'}
        loading={mutation.isPending}
        error={mutation.error?.message}
        onClose={close}
        onConfirm={(reason) => {
          if (banned) unban.mutate(user.id, { onSuccess: close });
          else ban.mutate({ id: user.id, reason }, { onSuccess: close });
        }}
      >
        {banned
          ? 'They will be able to sign in again, and their live listings will show to renters again.'
          : "They will be signed out straight away, won't be able to sign in, and their listings will be hidden from renters. You can unban them later."}
      </ConfirmDialog>
    </>
  );
}
