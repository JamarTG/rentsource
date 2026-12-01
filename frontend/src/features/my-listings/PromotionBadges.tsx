import { formatDate, type ListingPromotion } from '@rentsource/shared';
import { Tag } from '@/components/ui/Tag';

const NAMES = { featured: 'Featured', boost: 'Boosted' } as const;

/** An owner's current and upcoming promotions, e.g. "FEATURED until 7 Dec 2026". */
export function PromotionBadges({ promotions }: { promotions: ListingPromotion[] }) {
  if (promotions.length === 0) return null;
  return (
    <>
      {promotions.map((p) => (
        <span key={p.id} className="inline-flex items-center gap-1.5 text-xs text-subtle">
          <Tag tone={p.isActive ? 'positive' : 'neutral'}>{NAMES[p.type]}</Tag>
          {p.isActive ? `until ${formatDate(p.endsAt)}` : `from ${formatDate(p.startsAt)}`}
        </span>
      ))}
    </>
  );
}
