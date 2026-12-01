import { useParams } from 'react-router';
import { formatDate, formatJMD } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner, Spinner } from '@/components/ui/Spinner';
import { useOrder } from '@/features/payments/hooks';

export function OrderStatusPage() {
  const id = Number(useParams().id);
  const { data: order, isPending, isError } = useOrder(id);

  if (isPending) return <PageSpinner />;

  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader title={`Order #${id}`} description={order?.listing.title} />
      {isError && <Alert tone="error">This order couldn't be loaded.</Alert>}

      {order?.status === 'pending' && (
        <Card className="flex items-center gap-4">
          <Spinner />
          <div>
            <p className="font-semibold">Confirming your payment…</p>
            <p className="text-sm text-subtle">
              This usually takes a few seconds. You can leave this page; we'll email you when it's
              confirmed.
            </p>
          </div>
        </Card>
      )}

      {order?.status === 'paid' && (
        <>
          <Alert tone="success" title="Payment received">
            {order.listing.status === 'active' && order.listing.expiresAt
              ? `Your listing is live until ${formatDate(order.listing.expiresAt)}.`
              : 'Your purchase has been applied to your listing.'}{' '}
            A receipt is on its way to your email.
          </Alert>
          <Card className="mt-5">
            <ul className="space-y-1.5 text-sm">
              {order.items.map((item) => (
                <li key={item.kind} className="flex justify-between gap-4">
                  <span>{item.name}</span>
                  <span className="font-semibold">{formatJMD(item.priceCents)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
              <span className="font-bold">Total paid</span>
              <span className="text-xl font-bold">{formatJMD(order.totalCents)}</span>
            </div>
          </Card>
          <div className="mt-5 flex flex-wrap gap-3">
            {order.listing.status === 'active' && (
              <ButtonLink to={`/listings/${order.listing.slug}`}>View listing</ButtonLink>
            )}
            <ButtonLink to="/my/listings" variant="secondary">
              My listings
            </ButtonLink>
          </div>
        </>
      )}

      {(order?.status === 'failed' || order?.status === 'cancelled') && (
        <>
          <Alert tone="error" title="Your payment didn't go through">
            The payment wasn't completed, so your listing hasn't changed.
          </Alert>
          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink to={`/my/listings/${order.listing.id}/checkout`}>Try again</ButtonLink>
            <ButtonLink to="/my/listings" variant="secondary">
              My listings
            </ButtonLink>
          </div>
        </>
      )}
    </Container>
  );
}
