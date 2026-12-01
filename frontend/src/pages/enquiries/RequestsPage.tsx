import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { useEffect } from 'react';
import { ReceivedRow, SentRow } from '@/features/enquiries/RequestCards';
import {
  useMarkRequestsSeen,
  useReceivedEnquiries,
  useSentEnquiries,
} from '@/features/enquiries/hooks';

export function RequestsPage() {
  const received = useReceivedEnquiries();
  const sent = useSentEnquiries();
  const markSeen = useMarkRequestsSeen();
  const receivedLoaded = received.isSuccess;
  const { mutate: markAllSeen } = markSeen;
  useEffect(() => {
    if (receivedLoaded) markAllSeen();
  }, [receivedLoaded, markAllSeen]);
  const isPending = received.isPending || sent.isPending;
  const isError = received.isError || sent.isError;

  const items = [
    ...(received.data ?? []).map((enquiry) => ({ kind: 'received' as const, enquiry })),
    ...(sent.data ?? []).map((enquiry) => ({ kind: 'sent' as const, enquiry })),
  ].sort((a, b) => b.enquiry.createdAt.localeCompare(a.enquiry.createdAt));

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Requests"
        description="Requests you've received and sent. You arrange everything with each other directly by email or phone."
      />

      {isPending && <PageSpinner />}
      {isError && (
        <Alert tone="error">Your requests couldn't be loaded. Please refresh the page.</Alert>
      )}
      {!isPending && !isError && items.length === 0 && (
        <div className="rounded-2xl bg-surface px-6 py-14 text-center">
          <h2 className="text-lg font-semibold">No requests yet</h2>
          <p className="mt-1 text-subtle">
            Requests you send to owners, and requests renters send you, will all appear here.
          </p>
          <ButtonLink to="/" variant="secondary" className="mt-4">
            Browse items
          </ButtonLink>
        </div>
      )}
      <ul className="space-y-3">
        {items.map((item) =>
          item.kind === 'received' ? (
            <ReceivedRow key={`r-${item.enquiry.id}`} enquiry={item.enquiry} />
          ) : (
            <SentRow key={`s-${item.enquiry.id}`} enquiry={item.enquiry} />
          ),
        )}
      </ul>
    </Container>
  );
}
