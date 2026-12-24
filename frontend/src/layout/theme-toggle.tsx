import { Moon, Sun } from 'lucide-react';
import { cx, interactive } from '../components/styles';
import { setTheme, useTheme } from '../lib/theme';

type Props = {
  className: string;
  /** For the top bar: the icon alone until there is room for the words. */
  compact?: boolean;
};

/** Text color comes from the parent, like the sign-out button beside it. */
export function ThemeToggle({ className, compact }: Props) {
  const next = useTheme() === 'dark' ? 'light' : 'dark';
  const Icon = next === 'dark' ? Moon : Sun;
  const label = next === 'dark' ? 'Dark mode' : 'Light mode';

  return (
    <button
      type="button"
      title={compact ? label : undefined}
      onClick={() => setTheme(next)}
      className={cx(
        'flex h-11 shrink-0 items-center gap-3 rounded-xl',
        compact ? 'min-w-11 justify-center px-2' : 'w-full px-4',
        interactive,
        className,
      )}
    >
      <Icon aria-hidden size={24} strokeWidth={1.5} />
      <span className={compact ? 'sr-only text-sm xl:not-sr-only' : undefined}>{label}</span>
    </button>
  );
}
