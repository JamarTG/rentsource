import type { AdminUserSummary } from '@rentsource/shared';
import { Tag } from '@/components/ui/Tag';

export function UserTags({
  user,
}: {
  user: Pick<AdminUserSummary, 'status' | 'role' | 'emailVerified'>;
}) {
  return (
    <>
      {user.status === 'suspended' && <Tag tone="critical">Banned</Tag>}
      {user.status === 'deleted' && <Tag>Deleted</Tag>}
      {user.role === 'admin' && <Tag>Admin</Tag>}
      {!user.emailVerified && <Tag tone="attention">Email not confirmed</Tag>}
    </>
  );
}
