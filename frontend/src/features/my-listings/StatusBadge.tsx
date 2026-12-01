import { LISTING_STATUS_LABELS, type ListingStatus } from '@rentsource/shared';
import { Tag, type TagTone } from '@/components/ui/Tag';

const tones: Record<ListingStatus, TagTone> = {
  draft: 'neutral',
  pending_review: 'attention',
  pending_payment: 'attention',
  active: 'positive',
  paused: 'neutral',
  expired: 'neutral',
  rejected: 'critical',
  suspended: 'critical',
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  return <Tag tone={tones[status]}>{LISTING_STATUS_LABELS[status]}</Tag>;
}
