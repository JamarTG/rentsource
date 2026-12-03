import { emailLayout, escapeHtml, paragraph, type RenderedEmail } from '../layout.js';

/** Daily: the new wanted posts in an owner's categories (at most a handful listed). */
export function wantedDigestTemplate(p: {
  ownerName: string;
  /** All matching posts, including any not listed. */
  total: number;
  posts: { title: string; details: string; url: string }[];
  allUrl: string;
}): RenderedEmail {
  const people = p.total === 1 ? '1 person wants' : `${p.total} people want`;
  const more = p.total - p.posts.length;
  const rows = p.posts
    .map(
      (post) =>
        `<p style="margin:0 0 14px"><a href="${escapeHtml(post.url)}" style="font-size:16px;font-weight:700;color:#0f172a">${escapeHtml(post.title)}</a><br>` +
        `<span style="color:#475569">${escapeHtml(post.details)}</span></p>`,
    )
    .join('');
  return {
    subject: `${people} something you rent out`,
    html: emailLayout({
      label: 'Wanted',
      preheader: `New on Wanted today: ${p.posts.map((x) => x.title).join(', ')}`,
      heading: `${people} what you rent out`,
      bodyHtml:
        paragraph(
          `Hi ${p.ownerName}, these were posted on Wanted in the last day, in categories you rent in:`,
        ) +
        rows +
        (more > 0 ? paragraph(`And ${more} more.`) : '') +
        paragraph('Reply on JARentSource to offer yours.'),
      action: { label: 'See what people want', url: p.allUrl },
      footnote:
        'You get one of these a day at most, because you have live listings in these categories.',
    }),
    text:
      `Hi ${p.ownerName},\n\n${people} what you rent out:\n\n` +
      p.posts.map((post) => `- ${post.title} (${post.details})\n  ${post.url}`).join('\n') +
      (more > 0 ? `\n\nAnd ${more} more.` : '') +
      `\n\nSee all: ${p.allUrl}`,
  };
}
