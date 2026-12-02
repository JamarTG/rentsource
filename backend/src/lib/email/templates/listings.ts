import { BRAND, formatDate } from '@rentsource/shared';
import { emailLayout, paragraph, type RenderedEmail } from '../layout.js';

interface ListingRef {
  ownerName: string;
  title: string;
  url: string;
}

export function listingLiveTemplate(p: ListingRef & { expiresAt: Date }): RenderedEmail {
  const until = formatDate(p.expiresAt);
  return {
    subject: `Your listing is live: ${p.title}`,
    html: emailLayout({
      label: 'Your listings',
      preheader: `"${p.title}" is now live on ${BRAND.name}.`,
      heading: 'Your listing is live',
      bodyHtml:
        paragraph(
          `Hi ${p.ownerName}, "${p.title}" has been approved and is now visible to renters.`,
        ) + paragraph(`It will stay live until ${until}.`),
      action: { label: 'View your listing', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\n"${p.title}" has been approved and is now live on ${BRAND.name} until ${until}.\n\nView it: ${p.url}`,
  };
}

export function listingApprovedAwaitingPaymentTemplate(p: ListingRef): RenderedEmail {
  return {
    subject: `Approved: ${p.title}`,
    html: emailLayout({
      label: 'Your listings',
      preheader: 'Your listing was approved. Choose a listing period to publish it.',
      heading: 'Your listing was approved',
      bodyHtml:
        paragraph(`Hi ${p.ownerName}, "${p.title}" has been approved.`) +
        paragraph('Choose a listing period from your dashboard to publish it.'),
      action: { label: 'Go to your listings', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\n"${p.title}" has been approved. Choose a listing period from your dashboard to publish it:\n${p.url}`,
  };
}

export function listingRejectedTemplate(p: ListingRef & { reason: string }): RenderedEmail {
  return {
    subject: `Changes needed: ${p.title}`,
    html: emailLayout({
      label: 'Your listings',
      preheader: 'Your listing needs some changes before it can go live.',
      heading: 'Your listing needs changes',
      bodyHtml:
        paragraph(
          `Hi ${p.ownerName}, we reviewed "${p.title}" and it needs some changes before it can go live:`,
        ) +
        `<blockquote style="margin:0 0 14px;padding:10px 14px;border-left:3px solid #F97362;background:#F1F5F4">${paragraph(p.reason)}</blockquote>` +
        paragraph('Edit the listing and submit it again when you are ready.'),
      action: { label: 'Edit your listing', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\nWe reviewed "${p.title}" and it needs changes before it can go live:\n\n${p.reason}\n\nEdit and resubmit: ${p.url}`,
  };
}

export function listingSuspendedTemplate(p: ListingRef & { reason: string }): RenderedEmail {
  return {
    subject: `Listing suspended: ${p.title}`,
    html: emailLayout({
      label: 'Your listings',
      preheader: 'Your listing has been taken down.',
      heading: 'Your listing has been suspended',
      bodyHtml:
        paragraph(
          `Hi ${p.ownerName}, "${p.title}" has been taken down and is no longer visible to renters. Reason:`,
        ) +
        `<blockquote style="margin:0 0 14px;padding:10px 14px;border-left:3px solid #b42318;background:#F1F5F4">${paragraph(p.reason)}</blockquote>` +
        paragraph('If you believe this is a mistake, please reply to this email.'),
      action: { label: 'View your listings', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\n"${p.title}" has been suspended and is no longer visible to renters. Reason:\n\n${p.reason}\n\nYour listings: ${p.url}`,
  };
}

export function listingExpiringTemplate(p: ListingRef & { expiresAt: Date }): RenderedEmail {
  const until = formatDate(p.expiresAt);
  return {
    subject: `Ending soon: ${p.title}`,
    html: emailLayout({
      label: 'Your listings',
      preheader: `"${p.title}" stops showing on ${until}. Renew to keep it live.`,
      heading: 'Your listing ends soon',
      bodyHtml:
        paragraph(`Hi ${p.ownerName}, "${p.title}" will stop showing to renters on ${until}.`) +
        paragraph('Renew now to keep it live. The new period is added to the time you have left.'),
      action: { label: 'Renew your listing', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\n"${p.title}" will stop showing to renters on ${until}. Renew now to keep it live; the new period is added to the time you have left.\n\n${p.url}`,
  };
}
