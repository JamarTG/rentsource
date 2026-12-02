import type { DbOrTx } from '../../db/client.js';
import { staffActions, type User } from '../../db/schema/index.js';

/** Records a staff action for the admin overview's activity feed. */
export async function logStaffAction(
  dbOrTx: DbOrTx,
  admin: Pick<User, 'id'>,
  action: string,
  summary: string,
  link: string | null = null,
): Promise<void> {
  await dbOrTx.insert(staffActions).values({
    adminId: admin.id,
    action,
    summary: summary.slice(0, 300),
    link,
  });
}
