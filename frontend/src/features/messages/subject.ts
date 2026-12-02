import type { ConversationSummary } from '@rentsource/shared';
import { priceParts } from '@/features/listings/format';

export interface ChatSubject {
  title: string;
  /** Where the header links to; null for chats with nothing to open (staff chats, user side). */
  href: string | null;
  linkLabel: string;
  thumbUrl: string | null;
  detail: string;
  notice: string | null;
  /** The user is reading an official message from the RentSource team: style it as such. */
  official: boolean;
}

export function chatSubject(c: ConversationSummary): ChatSubject {
  if (c.staff) {
    if (c.staff.userId === null) {
      return {
        title: 'Official message',
        href: null,
        linkLabel: '',
        thumbUrl: null,
        detail: 'Official message from RentSource staff',
        notice:
          "Official message from RentSource staff. We'll never ask for your password or payment details here.",
        official: true,
      };
    }
    return {
      title: 'Staff chat',
      href: `/admin/users/${c.staff.userId}`,
      linkLabel: 'View user',
      thumbUrl: null,
      detail: 'Staff chat · they see you as the RentSource team',
      notice: "You're writing as the RentSource team. They don't see your name.",
      official: false,
    };
  }
  if (c.listing) {
    const price = priceParts(c.listing.priceCents, c.listing.pricePeriod);
    return {
      title: c.listing.title,
      href: `/listings/${c.listing.slug}`,
      linkLabel: 'View listing',
      thumbUrl: c.listing.thumbUrl,
      detail: `${c.listing.title} · ${price.amount} ${price.period}`,
      notice: c.listing.live ? null : "This listing isn't showing to renters right now.",
      official: false,
    };
  }
  const wanted = c.wanted;
  if (!wanted) {
    // Shouldn't happen, but never crash the inbox over an unexpected chat.
    return {
      title: 'Conversation',
      href: null,
      linkLabel: '',
      thumbUrl: null,
      detail: '',
      notice: null,
      official: false,
    };
  }
  return {
    title: `Wanted: ${wanted.title}`,
    href: `/wanted/${wanted.id}`,
    linkLabel: 'View post',
    thumbUrl: null,
    detail: `Wanted: ${wanted.title}`,
    notice: wanted.open ? null : 'This wanted post has been closed.',
    official: false,
  };
}
