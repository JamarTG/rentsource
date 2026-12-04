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
        paragraph('Renewing is free and takes one click. It keeps your listing live for longer.'),
      action: { label: 'Renew for free', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\n"${p.title}" will stop showing to renters on ${until}. Renewing is free and takes one click:\n\n${p.url}`,
  };
}

/** To staff: the automatic check flagged a listing, so it's waiting for a person to look. */
export function listingFlaggedTemplate(p: {
  title: string;
  reasons: string[];
  url: string;
}): RenderedEmail {
  const reasons = p.reasons.join(', ');
  return {
    subject: `Check this listing: ${p.title}`,
    html: emailLayout({
      label: 'Staff',
      preheader: `Flagged: ${reasons}. It stays hidden until you approve it.`,
      heading: 'A listing needs a look',
      bodyHtml:
        paragraph(`"${p.title}" was flagged by the automatic check: ${reasons}.`) +
        paragraph(
          'It stays hidden until you approve it. The owner is waiting, so the sooner the better.',
        ),
      action: { label: 'Review it', url: p.url },
    }),
    text: `"${p.title}" was flagged by the automatic check: ${reasons}.\n\nIt stays hidden until you approve it: ${p.url}`,
  };
}
