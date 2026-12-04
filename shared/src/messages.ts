import type { MessageKind } from './types.js';

/** How long after sending someone can unsend their own message. */
export const UNSEND_WINDOW_MS = 15 * 60 * 1000;
/** Shown in place of an unsent message. */
export const MESSAGE_DELETED_TEXT = 'Message deleted';

/** One-line text for a message in chat lists, emails and reports: photos read "📷 Photo". */
export function messagePreview(kind: MessageKind, body: string, deleted = false): string {
  if (deleted) return MESSAGE_DELETED_TEXT;
  if (kind !== 'photo') return body;
  return body ? `📷 ${body}` : '📷 Photo';
}
