import { useNavigate, useParams } from 'react-router';
import { formatJMD, PACKAGE_KIND_LABELS } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { useCompleteTestPayment, useTestCheckout } from '@/features/payments/hooks';

export function TestPaymentPage() {
  const reference = useParams().reference ?? '';
  const navigate = useNavigate();
  const { data, isPending, isError, error } = useTestCheckout(reference);
  const complete = useCompleteTestPayment(reference);

  if (isPending) return <PageSpinner />;

  const finish = (outcome: 'success' | 'decline') =>
    complete.mutate(outcome, {
      onSuccess: ({ orderId }) => navigate(`/checkout/orders/${orderId}`, { replace: true }),
    });

  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-3">
            Test payment <Tag tone="attention">Test mode</Tag>
          </span>
        }
        description="Development payment simulator."
      />
      <Alert tone="warning" title="No real money is charged" className="mb-5">
        This page stands in for a real payment provider while JARentSource is in development. No card
        details are collected. Choose an outcome to see how the app responds.
      </Alert>

      {isError && <Alert tone="error">{error.message}</Alert>}
      {data && (
        <Card>
          <p className="text-sm text-subtle">{data.order.listing.title}</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {data.order.items.map((item) => (
              <li key={item.kind} className="flex justify-between gap-4">
                <span>
                  {PACKAGE_KIND_LABELS[item.kind]}: {item.name}
                </span>
                <span className="font-semibold">{formatJMD(item.priceCents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
            <span className="font-bold">Total</span>
            <span className="text-xl font-bold">{formatJMD(data.amountCents)}</span>
          </div>

          {data.status !== 'pending' ? (
            <Alert tone="info" className="mt-4">
              This payment has already been completed.
            </Alert>
          ) : (
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Button
                size="lg"
                className="flex-1"
                loading={complete.isPending && complete.variables === 'success'}
                disabled={complete.isPending}
                onClick={() => finish('success')}
              >
                Simulate successful payment
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="flex-1"
                loading={complete.isPending && complete.variables === 'decline'}
                disabled={complete.isPending}
                onClick={() => finish('decline')}
              >
                Simulate declined card
              </Button>
            </div>
          )}
          {complete.error && (
            <Alert tone="error" className="mt-4">
              {complete.error.message}
            </Alert>
          )}
        </Card>
      )}
    </Container>
  );
}
