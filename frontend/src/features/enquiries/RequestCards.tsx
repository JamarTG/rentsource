import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  BRAND,
  formatDate,
  formatDayRange,
  formatRelativeDays,
  type ReceivedEnquiry,
  type SentEnquiry,
} from '@rentsource/shared';
import { ButtonLink, buttonClasses } from '@/components/ui/Button';
import { ChatIcon, MailSolidIcon, PhoneSolidIcon } from '@/components/ui/icons';
import { RateItem } from '@/features/ratings/RateItem';

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

function RequestRow({
  listing,
  who,
  when,
  createdAt,
  actions,
  footer,
}: {
  listing: { slug: string; title: string; thumbUrl: string | null };
  who: string;
  when: string;
  createdAt: string;
  actions: ReactNode;
  /** Full-width extra row under the request (e.g. rating the item). */
  footer?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface p-4">
      <Link to={`/listings/${listing.slug}`} className="shrink-0">
        {listing.thumbUrl ? (
          <img src={listing.thumbUrl} alt="" className="size-16 rounded-xl object-cover" />
        ) : (
          <span className="block size-16 rounded-xl bg-white" />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          to={`/listings/${listing.slug}`}
          className="block truncate font-semibold hover:underline"
        >
          {listing.title}
        </Link>
        <p className="text-sm">{who}</p>
        <p className="text-sm text-subtle">
          Needed {when} · {formatRelativeDays(createdAt)}
        </p>
      </div>
      <div className="flex w-full gap-2 sm:w-auto">{actions}</div>
      {footer}
    </li>
  );
}

export function ReceivedRow({ enquiry }: { enquiry: ReceivedEnquiry }) {
  const { renter } = enquiry;
  const subject = encodeURIComponent(`Re: ${enquiry.listing.title} on ${BRAND.name}`);
  return (
    <RequestRow
      listing={enquiry.listing}
      who={`From ${renter.name} · member since ${formatDate(renter.memberSince)}`}
      when={formatDayRange(enquiry.startDate, enquiry.endDate)}
      createdAt={enquiry.createdAt}
      actions={
        <>
          {enquiry.conversationId && (
            <ButtonLink
              to={`/messages/${enquiry.conversationId}`}
              size="sm"
              className="flex-1 sm:flex-none"
            >
              <ChatIcon className="size-4" />
              Message
            </ButtonLink>
          )}
          <a
            href={`mailto:${renter.email}?subject=${subject}`}
            className={buttonClasses('secondary', 'sm', 'flex-1 sm:flex-none')}
          >
            <MailSolidIcon className="size-4" />
            Email
          </a>
          {renter.phone && (
            <a
              href={telHref(renter.phone)}
              className={buttonClasses('secondary', 'sm', 'flex-1 sm:flex-none')}
            >
              <PhoneSolidIcon className="size-4" />
              Call
            </a>
          )}
        </>
      }
    />
  );
}

export function SentRow({ enquiry }: { enquiry: SentEnquiry }) {
  return (
    <RequestRow
      listing={enquiry.listing}
      who={`To ${enquiry.ownerName}`}
      when={formatDayRange(enquiry.startDate, enquiry.endDate)}
      createdAt={enquiry.createdAt}
      footer={<RateItem enquiry={enquiry} />}
      actions={
        <ButtonLink
          to={
            enquiry.conversationId
              ? `/messages/${enquiry.conversationId}`
              : `/listings/${enquiry.listing.slug}`
          }
          size="sm"
          className="flex-1 sm:flex-none"
        >
          <ChatIcon className="size-4" />
          Message
        </ButtonLink>
      }
    />
  );
}
