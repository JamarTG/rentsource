import { formatRelativeDays } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageSpinner } from '@/components/ui/Spinner';
import { EnquiryTabs } from '@/features/enquiries/EnquiryTabs';
import {
  EnquiryFacts,
  EnquiryListing,
  EnquiryMessage,
  EnquiryStatusTag,
} from '@/features/enquiries/EnquiryParts';
import { useSentEnquiries } from '@/features/enquiries/hooks';

/** Rental requests the signed-in user has sent to owners. */
export function SentEnquiriesPage() {
  const { data: enquiries, isPending, isError } = useSentEnquiries();

  return (
    <Container className="py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight">Requests</h1>
      <p className="mt-1 text-subtle">
        Requests you've sent. Owners reply to you directly by email or phone.
      </p>
      <EnquiryTabs />

      <div className="mt-6">
        {isPending && <PageSpinner />}
        {isError && (
          <Alert tone="error">Your requests couldn't be loaded. Please refresh the page.</Alert>
        )}
        {enquiries?.length === 0 && (
          <div className="rounded-2xl bg-surface px-6 py-14 text-center">
            <h2 className="text-lg font-semibold">You haven't sent any requests yet</h2>
            <p className="mt-1 text-subtle">
              Find something to rent and send the owner a request from its page.
            </p>
            <ButtonLink to="/" variant="secondary" className="mt-4">
              Browse items
            </ButtonLink>
          </div>
        )}
        <ul className="space-y-4">
          {enquiries?.map((enquiry) => (
            <li key={enquiry.id} className="rounded-xl border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <EnquiryListing listing={enquiry.listing} />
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
          ))}
        </ul>
      </div>
    </Container>
  );
}
