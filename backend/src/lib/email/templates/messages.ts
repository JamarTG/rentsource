import { BRAND } from '@rentsource/shared';
import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

export function newMessageTemplate(p: {
  recipientName: string;
  senderName: string;
  listingTitle: string;
  count: number;
  latest: string;
  url: string;
}): RenderedEmail {
  const what = p.count === 1 ? 'a new message' : `${p.count} new messages`;
  const preview = p.latest.length > 300 ? `${p.latest.slice(0, 300)}…` : p.latest;
  return {
    subject: `${p.senderName} sent you ${what} about ${p.listingTitle}`,
    html: emailLayout({
      preheader: preview,
      heading: `New message from ${p.senderName}`,
      bodyHtml:
        paragraph(
          `Hi ${p.recipientName}, ${p.senderName} sent you ${what} about "${p.listingTitle}" on ${BRAND.name}:`,
        ) +
        `<blockquote style="margin:0 0 16px;padding:12px 14px;border-left:3px solid #0F766E;background:#F1F5F4;white-space:pre-line">${escapeHtml(preview)}</blockquote>`,
      action: { label: 'Reply on RentSource', url: p.url },
      footnote: 'Replying to this email will not reach them. Use the button to reply in the chat.',
    }),
    text: `Hi ${p.recipientName},\n\n${p.senderName} sent you ${what} about "${p.listingTitle}":\n\n${preview}\n\nReply on ${BRAND.name}: ${p.url}`,
  };
}
