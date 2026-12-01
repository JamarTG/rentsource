import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { HeartIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import { useFavouriteIds, useToggleFavourite } from './hooks';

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
  const saved = ids?.has(listingId) ?? false;

  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    toggle.mutate({ listingId, saved: !saved });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
      className={`absolute flex size-8 items-center justify-center rounded-full bg-white/95 shadow-[0_1px_4px_rgba(0,0,0,0.18)] transition-transform hover:scale-105 active:scale-95 ${className}`}
    >
      <HeartIcon
        filled={saved}
        className={`size-[1.125rem] ${saved ? 'text-accent-600' : 'text-ink'}`}
      />
    </button>
  );
}
