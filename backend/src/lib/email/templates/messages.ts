import { BRAND } from '@rentsource/shared';
import { emailLayout, messageBubble, type EmailListing, type RenderedEmail } from '../layout.js';

export function newMessageTemplate(p: {
  recipientName: string;
  senderName: string;
  listingTitle: string;
  /** The listing (photo, price, place) when the chat is about one; not for Wanted chats. */
  listing?: EmailListing;
  count: number;
  latest: string;
  url: string;
}): RenderedEmail {
  const what = p.count === 1 ? 'a new message' : `${p.count} new messages`;
  const preview = p.latest.length > 300 ? `${p.latest.slice(0, 300)}…` : p.latest;
  const first = p.senderName.split(' ')[0] ?? p.senderName;
  return {
    subject: `${p.senderName} sent you ${what} about ${p.listingTitle}`,
    html: emailLayout({
      label: 'Messages',
      preheader: `${p.senderName}: ${preview}`,
      heading: p.listing
        ? `New message from ${p.senderName}`
        : `${p.senderName} replied about "${p.listingTitle}"`,
      listing: p.listing,
      bodyHtml: messageBubble({
        senderName: p.senderName,
        intro:
          p.count === 1
            ? `Hi ${p.recipientName}, ${p.senderName} wrote:`
            : `Hi ${p.recipientName}, ${p.senderName} sent ${p.count} messages. The latest:`,
        text: preview,
      }),
      action: { label: `Reply to ${first}`, url: p.url },
      footnote: `Reply on ${BRAND.name} so your chat stays in one place. Replying to this email won't reach ${first}.`,
    }),
    text: `Hi ${p.recipientName},\n\n${p.senderName} sent you ${what} about "${p.listingTitle}":\n\n${preview}\n\nReply on ${BRAND.name}: ${p.url}`,
  };
}
