import type React from 'react';
import { useSearchParams } from 'react-router';
import {
  BRAND,
  ENQUIRY_STATUSES,
  ENQUIRY_STATUS_LABELS,
  formatRelativeDays,
  type EnquiryStatus,
  type ReceivedEnquiry,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink, buttonClasses } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageSpinner } from '@/components/ui/Spinner';
import { EnquiryTabs } from '@/features/enquiries/EnquiryTabs';
import {
  EnquiryFacts,
  EnquiryListing,
  EnquiryMessage,
  EnquiryStatusTag,
} from '@/features/enquiries/EnquiryParts';
import { useReceivedEnquiries, useUpdateEnquiryStatus } from '@/features/enquiries/hooks';

const filterPill = (active: boolean) =>
  `inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
    active ? 'border-ink bg-ink text-white' : 'border-ink/60 bg-white text-ink hover:border-ink'
  }`;

/** Rental requests other people sent about the signed-in user's listings. */
export function ReceivedEnquiriesPage() {
  const [params, setParams] = useSearchParams();
  const status = ENQUIRY_STATUSES.find((s) => s === params.get('status'));
  const { data: enquiries, isPending, isError } = useReceivedEnquiries(status);

  return (
    <Container className="py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight">Requests</h1>
      <p className="mt-1 text-subtle">
        People who want to rent your items. Reply to them directly.
      </p>
      <EnquiryTabs />

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className={filterPill(!status)} onClick={() => setParams({})}>
          All
        </button>
        {ENQUIRY_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className={filterPill(status === s)}
            onClick={() => setParams({ status: s })}
          >
            {ENQUIRY_STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {isPending && <PageSpinner />}
        {isError && (
          <Alert tone="error">Your requests couldn't be loaded. Please refresh the page.</Alert>
        )}
        {enquiries?.length === 0 && (
          <div className="rounded-2xl bg-surface px-6 py-14 text-center">
            <h2 className="text-lg font-semibold">{status ? 'Nothing here' : 'No requests yet'}</h2>
            <p className="mt-1 text-subtle">
              {status
                ? 'No requests with this status.'
                : `When someone wants to rent one of your items, their request will appear here and we'll email you.`}
            </p>
            {!status && (
              <ButtonLink to="/my/listings" variant="secondary" className="mt-4">
                View my listings
              </ButtonLink>
            )}
          </div>
        )}
        <ul className="space-y-4">
          {enquiries?.map((enquiry) => (
            <ReceivedCard key={enquiry.id} enquiry={enquiry} />
          ))}
        </ul>
      </div>
    </Container>
  );
}

function ReceivedCard({ enquiry }: { enquiry: ReceivedEnquiry }) {
  const update = useUpdateEnquiryStatus();
  const setStatus = (status: EnquiryStatus) => update.mutate({ id: enquiry.id, status });
  const { renter } = enquiry;
  const replySubject = encodeURIComponent(`Re: ${enquiry.listing.title} on ${BRAND.name}`);

  return (
    <li className="rounded-xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <EnquiryListing listing={enquiry.listing} />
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
