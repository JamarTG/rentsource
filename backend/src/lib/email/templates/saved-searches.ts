import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

export interface SavedSearchSection {
  label: string;
  total: number;
  listings: { title: string; price: string; place: string; url: string }[];
  resultsUrl: string;
}

const newListings = (n: number) => (n === 1 ? '1 new listing' : `${n} new listings`);

/**
 * The daily saved-search email: one section per search that has new listings. People get at
 * most one of these a day, however many searches they've saved.
 */
export function savedSearchAlertTemplate(p: {
  name: string;
  sections: SavedSearchSection[];
  manageUrl: string;
}): RenderedEmail {
  const single = p.sections.length === 1 ? p.sections[0]! : null;
  const subject = single
    ? `${newListings(single.total)} for your search: ${single.label}`
    : `New listings for ${p.sections.length} of your saved searches`;

  const sectionHtml = (section: SavedSearchSection) => {
    const rows = section.listings
      .map(
        (l) =>
          `<tr><td style="padding:10px 0;border-bottom:1px solid #E2E8F0">` +
          `<a href="${escapeHtml(l.url)}" style="font-weight:600;color:#0F172A;text-decoration:none">${escapeHtml(l.title)}</a><br>` +
          `<span style="color:#475569;font-size:14px">${escapeHtml(l.price)} · ${escapeHtml(l.place)}</span></td></tr>`,
      )
      .join('');
    const more =
      section.total > section.listings.length
        ? `<p style="margin:0 0 20px"><a href="${escapeHtml(section.resultsUrl)}" style="color:#0C615B;font-weight:600">See all ${section.total}</a></p>`
        : '';
    const heading = single
      ? ''
      : `<p style="margin:20px 0 4px;font-weight:700">${escapeHtml(section.label)} · ${newListings(section.total)}</p>`;
    return `${heading}<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 8px">${rows}</table>${more}`;
  };

  const intro = single
    ? `Hi ${p.name}, here's what's new for "${single.label}":`
    : `Hi ${p.name}, here's what's new for your saved searches:`;
  const footnote =
    'You get at most one of these emails a day. To stop them, click the search bar on JARentSource and turn off the bell next to a search.';

  const textSections = p.sections
    .map(
      (s) =>
        `${s.label} (${newListings(s.total)}):\n\n` +
        s.listings.map((l) => `${l.title} (${l.price}, ${l.place})\n${l.url}`).join('\n\n') +
        `\n\nAll results: ${s.resultsUrl}`,
    )
    .join('\n\n---\n\n');

  return {
    subject,
    html: emailLayout({
      label: 'Saved searches',
      preheader: single
        ? `${newListings(single.total)} match "${single.label}".`
        : `New listings for ${p.sections.length} of your saved searches.`,
      heading: single
        ? `${newListings(single.total)} for your saved search`
        : 'New for your saved searches',
      bodyHtml: paragraph(intro) + p.sections.map(sectionHtml).join(''),
      ...(single ? { action: { label: 'See results', url: single.resultsUrl } } : {}),
      footnote,
    }),
    text: `Hi ${p.name},\n\n${textSections}\n\n${footnote}\nManage alerts: ${p.manageUrl}`,
  };
}
