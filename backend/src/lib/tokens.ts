import { createHash, randomBytes } from 'node:crypto';

/** 32 random bytes as base64url (43 chars). Sent to the user; never stored. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 hex digest. Stored instead of the raw token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
