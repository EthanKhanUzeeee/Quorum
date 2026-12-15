import { Moon, Sun } from 'lucide-react';
import { cx, interactive } from '../components/styles';
import { setTheme, useTheme } from '../lib/theme';

/** Text color comes from the parent, like the sign-out button beside it. */
export function ThemeToggle({ className }: { className: string }) {
  const next = useTheme() === 'dark' ? 'light' : 'dark';
  const Icon = next === 'dark' ? Moon : Sun;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className={cx(
        'flex h-11 w-full shrink-0 items-center gap-3 rounded-xl px-4 active:scale-[0.98]',
        interactive,
        className,
      )}
    >
      <Icon aria-hidden size={24} strokeWidth={1.5} />
      {next === 'dark' ? 'Dark mode' : 'Light mode'}
    </button>
  );
}
