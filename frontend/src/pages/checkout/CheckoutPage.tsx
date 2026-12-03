import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import {
  formatDate,
  formatJMD,
  PACKAGE_KIND_LABELS,
  PROMOTION_DESCRIPTIONS,
  type ListingPackage,
  type ListingStatus,
  type PackageKind,
} from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { BackLink } from '@/components/ui/BackLink';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { OptionCard } from '@/components/ui/OptionCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMyListing } from '@/features/my-listings/hooks';
import { useCheckout, usePackages } from '@/features/payments/hooks';

/** Promotions are for listings that are up. Listing itself is free. */
const PURCHASABLE: ListingStatus[] = ['active', 'paused'];

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function CheckoutPage() {
  const id = Number(useParams().id);
  const listing = useMyListing(id);
  const packages = usePackages();
  const checkout = useCheckout(id);
  const [chosen, setChosen] = useState<Partial<Record<PackageKind, number>>>({});

  if (listing.isPending || packages.isPending) return <PageSpinner />;
  if (listing.isError || packages.isError) {
    return (
      <Container size="narrow" className="py-8 sm:py-10">
        <Alert tone="error">This page couldn't be loaded. Please refresh.</Alert>
      </Container>
    );
  }

  const l = listing.data;
  const byKind = (kind: PackageKind) => packages.data.filter((p) => p.kind === kind);
  const items = packages.data.filter((p) => Object.values(chosen).includes(p.id));
  const total = items.reduce((sum, p) => sum + p.priceCents, 0);
  const choose = (kind: PackageKind, packageId: number | undefined) =>
    setChosen((current) => ({ ...current, [kind]: packageId }));

  const title = 'Promote your listing';
  const back = <BackLink to={`/my/listings/${l.id}`}>Back to listing</BackLink>;

  if (!PURCHASABLE.includes(l.status)) {
    return (
      <Container size="narrow" className="py-8 sm:py-10">
        <PageHeader before={back} title={title} description={l.title} />
        <Alert tone="info">Promotions can be bought while your listing is live.</Alert>
      </Container>
    );
  }

  const pay = () => {
    checkout.mutate(
      items.map((p) => p.id),
      {
        onSuccess: ({ checkoutUrl }) => window.location.assign(checkoutUrl),
      },
    );
  };

  return (
    <Container size="narrow" className="py-8 sm:py-10">
      <PageHeader
        before={back}
        title={title}
        description={
          <>
            {l.title}
            {l.status === 'active' && l.expiresAt && <> · live until {formatDate(l.expiresAt)}</>}
            {l.status === 'paused' && l.expiresAt && (
              <> · paused, up until {formatDate(l.expiresAt)}</>
            )}
          </>
        }
      />

      {packages.data.length === 0 ? (
        <Alert tone="info" title="Promotions aren't available yet">
          We're setting up promotion prices. Please check back soon.
        </Alert>
      ) : (
        <div className="space-y-5">
          {(['featured', 'boost'] as const).map((kind) =>
            byKind(kind).length === 0 ? null : (
              <Section
                key={kind}
                title={PACKAGE_KIND_LABELS[kind]}
                note={`${PROMOTION_DESCRIPTIONS[kind]} Shown with a "Sponsored" label.`}
              >
                <OptionCard
                  name={kind}
                  checked={chosen[kind] === undefined}
                  onChange={() => choose(kind, undefined)}
                  title={`No ${PACKAGE_KIND_LABELS[kind].toLowerCase()}`}
                />
                {byKind(kind).map((p) => (
                  <PackageOption
                    key={p.id}
                    pkg={p}
                    checked={chosen[kind] === p.id}
                    onChange={() => choose(kind, p.id)}
                  />
                ))}
              </Section>
            ),
          )}

          <Card>
            <h2 className="text-lg font-bold">Summary</h2>
            {items.length === 0 ? (
              <p className="mt-2 text-sm text-subtle">Choose at least one package.</p>
            ) : (
              <ul className="mt-3 space-y-1.5 text-sm">
                {items.map((p) => (
                  <li key={p.id} className="flex justify-between gap-4">
                    <span className="min-w-0 truncate" title={p.name}>
                      {PACKAGE_KIND_LABELS[p.kind]}: {p.name}
                    </span>
                    <span className="font-semibold">{formatJMD(p.priceCents)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
              <span className="font-bold">Total</span>
              <span className="text-xl font-bold">{formatJMD(total)}</span>
            </div>
            {checkout.error && (
              <Alert tone="error" className="mt-4">
                {checkout.error.message}
              </Alert>
            )}
            <Button
              size="lg"
              className="mt-4 w-full"
              disabled={items.length === 0}
              loading={checkout.isPending || checkout.isSuccess}
              onClick={pay}
            >
              Continue to payment
            </Button>
            <p className="mt-3 text-center text-xs text-subtle">
              You'll pay on our payment provider's secure page. Your listing updates as soon as the
              payment is confirmed. We never see or store your card details.
            </p>
          </Card>
        </div>
      )}
    </Container>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-0.5 text-sm text-subtle">{note}</p>
      <div className="mt-4 space-y-2">{children}</div>
    </Card>
  );
}

function PackageOption({
  pkg,
  checked,
  onChange,
}: {
  pkg: ListingPackage;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <OptionCard
      name={pkg.kind}
      checked={checked}
      onChange={onChange}
      title={pkg.name}
      description={days(pkg.durationDays)}
      aside={formatJMD(pkg.priceCents)}
    />
  );
}
