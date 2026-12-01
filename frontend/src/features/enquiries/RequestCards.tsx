import type React from 'react';
import {
  BRAND,
  formatRelativeDays,
  type EnquiryStatus,
  type ReceivedEnquiry,
  type SentEnquiry,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Tag } from '@/components/ui/Tag';
import { EnquiryFacts, EnquiryListing, EnquiryMessage, EnquiryStatusTag } from './EnquiryParts';
import { useUpdateEnquiryStatus } from './hooks';

export function ReceivedCard({ enquiry }: { enquiry: ReceivedEnquiry }) {
  const update = useUpdateEnquiryStatus();
  const setStatus = (status: EnquiryStatus) => update.mutate({ id: enquiry.id, status });
  const { renter } = enquiry;
  const replySubject = encodeURIComponent(`Re: ${enquiry.listing.title} on ${BRAND.name}`);

  return (
    <li className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Tag>Received</Tag>
          <EnquiryListing listing={enquiry.listing} />
        </div>
        <div className="flex items-center gap-2 text-sm text-subtle">
          {formatRelativeDays(enquiry.createdAt)}
          <EnquiryStatusTag status={enquiry.status} view="owner" />
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <EnquiryFacts
          startDate={enquiry.startDate}
          endDate={enquiry.endDate}
          fulfilment={enquiry.fulfilment}
          extra={[
            ['From', renter.name],
            [
              'Email',
              <a href={`mailto:${renter.email}`} className="hover:underline">
                {renter.email}
              </a>,
            ],
            ...(renter.phone
              ? ([
                  [
                    'Phone',
                    <a
                      href={`tel:${renter.phone.replace(/[^\d+]/g, '')}`}
                      className="hover:underline"
                    >
                      {renter.phone}
                    </a>,
                  ],
                ] as [string, React.ReactNode][])
              : []),
          ]}
        />
        <EnquiryMessage>{enquiry.message}</EnquiryMessage>
      </div>

      {update.error && (
        <Alert tone="error" className="mt-3">
          {update.error.message}
        </Alert>
      )}

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <a
          href={`mailto:${renter.email}?subject=${replySubject}`}
          className={buttonClasses('primary', 'sm')}
          onClick={() => enquiry.status === 'new' && setStatus('replied')}
        >
          Reply by email
        </a>
        {renter.phone && (
          <a
            href={`tel:${renter.phone.replace(/[^\d+]/g, '')}`}
            className={buttonClasses('secondary', 'sm')}
          >
            Call
          </a>
        )}
        {enquiry.status === 'new' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setStatus('replied')}
            loading={update.isPending}
          >
            Mark as replied
          </Button>
        )}
        {enquiry.status !== 'closed' ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStatus('closed')}
            disabled={update.isPending}
          >
            Close
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStatus('new')}
            disabled={update.isPending}
          >
            Reopen
          </Button>
        )}
      </div>
    </li>
  );
}

export function SentCard({ enquiry }: { enquiry: SentEnquiry }) {
  return (
    <li className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Tag>Sent</Tag>
          <EnquiryListing listing={enquiry.listing} />
        </div>
        <div className="flex items-center gap-2 text-sm text-subtle">
          {formatRelativeDays(enquiry.createdAt)}
          <EnquiryStatusTag status={enquiry.status} view="renter" />
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <EnquiryFacts
          startDate={enquiry.startDate}
          endDate={enquiry.endDate}
          fulfilment={enquiry.fulfilment}
          extra={[['Owner', enquiry.ownerName]]}
        />
        <EnquiryMessage>{enquiry.message}</EnquiryMessage>
      </div>
    </li>
  );
}
