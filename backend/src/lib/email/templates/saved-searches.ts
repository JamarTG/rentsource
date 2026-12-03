import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

export function savedSearchAlertTemplate(p: {
  name: string;
  label: string;
  total: number;
  listings: { title: string; price: string; place: string; url: string }[];
  resultsUrl: string;
  manageUrl: string;
}): RenderedEmail {
  const what = p.total === 1 ? '1 new listing' : `${p.total} new listings`;
  const rows = p.listings
    .map(
      (l) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #E2E8F0">` +
        `<a href="${escapeHtml(l.url)}" style="font-weight:600;color:#0F172A;text-decoration:none">${escapeHtml(l.title)}</a><br>` +
        `<span style="color:#475569;font-size:14px">${escapeHtml(l.price)} · ${escapeHtml(l.place)}</span></td></tr>`,
    )
    .join('');
  return {
    subject: `${what} for your search: ${p.label}`,
    html: emailLayout({
      label: 'Saved searches',
      preheader: `${what} match "${p.label}".`,
      heading: `${what} for your saved search`,
      bodyHtml:
        paragraph(`Hi ${p.name}, here's what's new for "${p.label}":`) +
        `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 16px">${rows}</table>`,
      action: {
        label: p.total > p.listings.length ? `See all ${p.total}` : 'See results',
        url: p.resultsUrl,
      },
      footnote:
        'To stop these, click the search bar on JARentSource and turn off the bell next to this search.',
    }),
    text: `Hi ${p.name},\n\n${what} for "${p.label}":\n\n${p.listings.map((l) => `${l.title} (${l.price}, ${l.place})\n${l.url}`).join('\n\n')}\n\nAll results: ${p.resultsUrl}\nManage alerts: ${p.manageUrl}`,
  };
}
