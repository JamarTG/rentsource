import type { CurrentUser } from '@rentsource/shared';
import type { User } from '../../db/schema/index.js';

/** The signed-in user's view of their own account. Never includes the password hash. */
export function toCurrentUser(user: User): CurrentUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    hasPassword: user.hasPassword,
    googleLinked: user.googleSub !== null,
    createdAt: user.createdAt.toISOString(),
  };
}
