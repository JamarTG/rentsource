import { Tag } from '@/components/ui/Tag';

export function DeliveryTag({
  available,
  feeCents,
}: {
  available: boolean;
  feeCents: number | null;
}) {
  if (!available) return null;
  return <Tag tone="positive">{feeCents === 0 ? 'Free delivery' : 'Delivery'}</Tag>;
}
