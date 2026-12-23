import { useLocation } from 'react-router';
import type { User } from '../lib/types';
import { pageTitle } from './nav-items';

function initials(user: User): string {
  const words = (user.name.trim() || user.email).split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (words[0].slice(0, 1) + last).toUpperCase();
}

export function TopBar({ user }: { user: User }) {
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-line bg-page px-4 pt-[env(safe-area-inset-top)] md:hidden">
      <span
        role="img"
        aria-label={user.name || user.email}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ice text-sm font-semibold text-navy"
      >
        {initials(user)}
      </span>
      <p className="font-display text-xl font-semibold text-navy">{pageTitle(pathname)}</p>
    </header>
  );
}
