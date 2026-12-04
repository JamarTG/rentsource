import type { MessageKind } from './types.js';

/** One-line text for a message in chat lists, emails and reports: photos read "📷 Photo". */
export function messagePreview(kind: MessageKind, body: string): string {
  if (kind !== 'photo') return body;
  return body ? `📷 ${body}` : '📷 Photo';
}
