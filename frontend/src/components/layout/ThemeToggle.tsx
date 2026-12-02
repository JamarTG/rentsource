import { MoonIcon, SunIcon } from '@/components/ui/icons';
import { toggleTheme, useIsDark } from '@/lib/theme';

/**
 * One icon that switches between light and dark: a moon in light mode, a sun in dark mode.
 * Follows the device until it's first used; after that the choice is remembered.
 */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const dark = useIsDark();
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`flex items-center justify-center rounded-full text-ink transition-colors hover:bg-surface ${className}`}
    >
      <span key={dark ? 'sun' : 'moon'} className="flex motion-safe:animate-spin-in">
        {dark ? <SunIcon className="size-[1.125rem]" /> : <MoonIcon className="size-[1.125rem]" />}
      </span>
    </button>
  );
}
