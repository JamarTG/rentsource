import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

export function wantedMatchTemplate(p: {
  ownerName: string;
  posterName: string;
  title: string;
  parish: string;
  budget: string | null;
  yourListing: string;
  url: string;
}): RenderedEmail {
  const details = [p.parish, p.budget ? `Budget ${p.budget}` : null].filter(Boolean).join(' · ');
  return {
    subject: `Someone is looking for: ${p.title}`,
    html: emailLayout({
      preheader: `${p.posterName} in ${p.parish} wants to rent something like your "${p.yourListing}".`,
      heading: 'Someone wants what you rent out',
      bodyHtml:
        paragraph(`Hi ${p.ownerName}, ${p.posterName} posted that they're looking for:`) +
        `<p style="margin:0 0 6px;font-size:17px;font-weight:700">${escapeHtml(p.title)}</p>` +
        `<p style="margin:0 0 16px;color:#475569">${escapeHtml(details)}</p>` +
        paragraph(
          `You rent out "${p.yourListing}", so you might be able to help. Reply on RentSource to offer it.`,
        ),
      action: { label: 'See the post and reply', url: p.url },
      footnote: 'You get these because you have a live listing in the same category.',
    }),
    text: `Hi ${p.ownerName},\n\n${p.posterName} is looking for: ${p.title}\n${details}\n\nYou rent out "${p.yourListing}", so you might be able to help.\n\nReply: ${p.url}`,
  };
}
