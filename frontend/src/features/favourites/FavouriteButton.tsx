import { useState, type CSSProperties, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { raisedSurface } from '@/components/ui/Button';
import { HeartIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { useFavouriteIds, useToggleFavourite } from './hooks';

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * The save heart on listing photos. Saving should feel good: the heart pops, a coral ring
 * spreads, six sparks fly out and phones give a tiny buzz. Un-saving just shrinks a little.
 * All motion is skipped for people who've asked their device to reduce motion.
 */
export function FavouriteButton({
  listingId,
  title,
  className = 'right-2.5 top-2.5',
}: {
  listingId: number;
  title: string;
  className?: string;
}) {
  const { data: user } = useCurrentUser();
  const { data: ids } = useFavouriteIds();
  const toggle = useToggleFavourite();
  const navigate = useNavigate();
  const location = useLocation();
  // Bumped on every tap so the animation replays; the sign says which way it went.
  const [burst, setBurst] = useState(0);
  const saved = ids?.has(listingId) ?? false;
  if (user?.role === 'admin') return null;

  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    const saving = !saved;
    setBurst((n) => (saving ? Math.abs(n) + 1 : -(Math.abs(n) + 1)));
    if (saving && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigator.vibrate?.(12);
    }
    toggle.mutate({ listingId, saved: saving });
  };

  const celebrating = burst > 0 && saved;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
      className={`absolute flex size-8 items-center justify-center rounded-full ${raisedSurface} transition-transform hover:scale-105 active:scale-95 ${className}`}
    >
      {celebrating && (
        <span
          key={`fx-${burst}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <span className="absolute inset-0 rounded-full border-2 border-accent-400 opacity-0 motion-safe:animate-heart-ring" />
          {SPARK_ANGLES.map((angle) => (
            <span
              key={angle}
              style={{ '--angle': `${angle}deg` } as CSSProperties}
              className="absolute left-1/2 top-1/2 -ml-[2px] -mt-[2px] size-1 rounded-full bg-accent-400 opacity-0 motion-safe:animate-heart-spark"
            />
          ))}
        </span>
      )}
      <span
        key={`heart-${burst}`}
        className={`flex ${
          burst === 0
            ? ''
            : burst > 0
              ? 'motion-safe:animate-heart-pop'
              : 'motion-safe:animate-heart-shrink'
        }`}
      >
        <HeartIcon
          filled={saved}
          className={`size-[1.125rem] transition-colors ${saved ? 'text-accent-600' : 'text-ink'}`}
        />
      </span>
    </button>
  );
}
