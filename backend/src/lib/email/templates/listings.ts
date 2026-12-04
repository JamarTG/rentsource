import { BRAND } from '@rentsource/shared';
import { emailLayout, paragraph, type RenderedEmail } from '../layout.js';

interface ListingRef {
  ownerName: string;
  title: string;
  url: string;
}

export function listingLiveTemplate(p: ListingRef): RenderedEmail {
  return {
    subject: `Your listing is live: ${p.title}`,
    html: emailLayout({
      label: 'Your listings',
      preheader: `"${p.title}" is now live on ${BRAND.name}.`,
      heading: 'Your listing is live',
      bodyHtml:
        paragraph(
          `Hi ${p.ownerName}, "${p.title}" has been approved and is now visible to renters.`,
        ) + paragraph('It stays up for free for as long as you want. No need to renew.'),
      action: { label: 'View your listing', url: p.url },
    }),
    text: `Hi ${p.ownerName},\n\n"${p.title}" has been approved and is now live on ${BRAND.name}. It stays up for free for as long as you want.\n\nView it: ${p.url}`,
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

/**
 * Sent when an owner with live listings hasn't used the site for a while, shortly before their
 * listings get the "May no longer be available" tag. One click (no sign-in) keeps them fresh.
 */
export function stillHaveItTemplate(p: {
  ownerName: string;
  titles: string[];
  keepUrl: string;
  manageUrl: string;
}): RenderedEmail {
  const shown = p.titles.slice(0, 3);
  const more = p.titles.length - shown.length;
  const list = shown.map((t) => `"${t}"`).join(', ') + (more > 0 ? ` and ${more} more` : '');
  const one = p.titles.length === 1;
  return {
    subject: one ? `Still have it? ${p.titles[0]}` : 'Still have your items for rent?',
    html: emailLayout({
      label: 'Your listings',
      preheader: 'One click keeps your listings looking fresh to renters.',
      heading: one ? 'Still have it for rent?' : 'Still have these for rent?',
      bodyHtml:
        paragraph(
          `Hi ${p.ownerName}, your ${one ? 'listing' : 'listings'} ${list} ${one ? 'is' : 'are'} still up on ${BRAND.name}.`,
        ) +
        paragraph(
          'We haven’t seen you in a while. If you still have them, tap the button so renters know you’re around. Otherwise they’ll soon show “May no longer be available”.',
        ) +
        paragraph(
          `Don’t have something any more? <a href="${p.manageUrl}">Pause or remove it</a>.`,
        ),
      action: { label: 'Yes, keep them up', url: p.keepUrl },
    }),
    text: `Hi ${p.ownerName},\n\nYour ${one ? 'listing' : 'listings'} ${list} ${one ? 'is' : 'are'} still up on ${BRAND.name}. We haven't seen you in a while: if you still have them, keep them looking fresh with one click:\n\n${p.keepUrl}\n\nOtherwise they'll soon show "May no longer be available". Pause or remove items here: ${p.manageUrl}`,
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
