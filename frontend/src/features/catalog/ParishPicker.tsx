import { useNavigate } from 'react-router';
import { searchPath } from '@rentsource/shared';
import { DropdownMenu, menuItemClass, menuTriggerClass } from '@/components/ui/DropdownMenu';
import { CheckIcon, MapPinIcon } from '@/components/ui/icons';
import { setPreferredParish, usePreferredParish } from '@/lib/preferredParish';
import { useParishes } from './hooks';

export function ParishPicker() {
  const { data: parishes } = useParishes();
  const preferred = usePreferredParish();
  const navigate = useNavigate();
  const current = parishes?.find((p) => p.slug === preferred);

  const choose = (slug: string | null, close: () => void) => {
    setPreferredParish(slug);
    close();
    navigate(searchPath(null, slug));
  };

  return (
    <DropdownMenu
      triggerClassName={menuTriggerClass}
      label={
        <span className="inline-flex items-center gap-1 lowercase">
          <MapPinIcon className="size-4" />
          {current?.name ?? 'All Jamaica'}
        </span>
      }
    >
      {(close) => (
        <ul className="scrollbar-brand max-h-[26rem] overflow-y-auto">
          {[{ slug: null as string | null, name: 'All Jamaica' }, ...(parishes ?? [])].map((p) => (
            <li key={p.slug ?? 'all'}>
              <button
                type="button"
                className={`${menuItemClass} lowercase`}
                onClick={() => choose(p.slug, close)}
              >
                <span className="flex-1">{p.name}</span>
                {(p.slug ?? null) === (current?.slug ?? null) && <CheckIcon className="size-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </DropdownMenu>
  );
}
