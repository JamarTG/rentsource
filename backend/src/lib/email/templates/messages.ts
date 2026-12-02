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

/** A user gets a message from staff. Never shows the staff member's own name. */
export function staffMessageTemplate(p: {
  recipientName: string;
  count: number;
  latest: string;
  url: string;
}): RenderedEmail {
  const preview = p.latest.length > 500 ? `${p.latest.slice(0, 500)}…` : p.latest;
  return {
    subject: `A message from the ${BRAND.name} team`,
    html: emailLayout({
      label: `${BRAND.name} team`,
      preheader: preview,
      heading: `A message from the ${BRAND.name} team`,
      bodyHtml: messageBubble({
        senderName: `${BRAND.name} team`,
        intro:
          p.count === 1
            ? `Hi ${p.recipientName}, the ${BRAND.name} team wrote:`
            : `Hi ${p.recipientName}, the ${BRAND.name} team sent ${p.count} messages. The latest:`,
        text: preview,
      }),
      action: { label: 'Read and reply', url: p.url },
      footnote: `This is an official message from ${BRAND.name} staff. We'll never ask for your password or payment details by message or email.`,
    }),
    text: `Hi ${p.recipientName},\n\nThe ${BRAND.name} team sent you a message:\n\n${preview}\n\nRead and reply: ${p.url}\n\nWe'll never ask for your password or payment details by message or email.`,
  };
}

/** Staff get a user's reply to a staff chat. */
export function staffReplyTemplate(p: {
  senderName: string;
  latest: string;
  url: string;
}): RenderedEmail {
  const preview = p.latest.length > 500 ? `${p.latest.slice(0, 500)}…` : p.latest;
  return {
    subject: `${p.senderName} replied to the ${BRAND.name} team`,
    html: emailLayout({
      label: 'Staff messages',
      preheader: preview,
      heading: `${p.senderName} replied`,
      bodyHtml: messageBubble({
        senderName: p.senderName,
        intro: `${p.senderName} wrote:`,
        text: preview,
      }),
      action: { label: 'Open the chat', url: p.url },
    }),
    text: `${p.senderName} replied:\n\n${preview}\n\nOpen the chat: ${p.url}`,
  };
}
