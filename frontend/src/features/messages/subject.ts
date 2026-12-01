import type { ConversationSummary } from '@rentsource/shared';
import { priceParts } from '@/features/listings/format';

export interface ChatSubject {
  title: string;
  href: string;
  linkLabel: string;
  thumbUrl: string | null;
  detail: string;
  notice: string | null;
}

export function chatSubject(c: ConversationSummary): ChatSubject {
  if (c.listing) {
    const price = priceParts(c.listing.priceCents, c.listing.pricePeriod);
    return {
      title: c.listing.title,
      href: `/listings/${c.listing.slug}`,
      linkLabel: 'View listing',
      thumbUrl: c.listing.thumbUrl,
      detail: `${c.listing.title} · ${price.amount} ${price.period}`,
      notice: c.listing.live ? null : "This listing isn't showing to renters right now.",
    };
  }
  const wanted = c.wanted!;
  return {
    title: `Wanted: ${wanted.title}`,
    href: `/wanted/${wanted.id}`,
    linkLabel: 'View post',
    thumbUrl: null,
    detail: `Wanted: ${wanted.title}`,
    notice: wanted.open ? null : 'This wanted post has been closed.',
  };
}
