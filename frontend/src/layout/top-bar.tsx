import { Link, useLocation } from 'react-router';
import { QuorumLogo } from '../components/quorum-logo';
import { cx, interactive, monoLabel } from '../components/styles';
import { useSectionTo } from '../lib/section';
import type { User } from '../lib/types';
import { pageTitle } from './nav-items';
import { RoleSwitcher } from './role-switcher';
import { SignOutButton } from './sign-out-button';
import { ThemeToggle } from './theme-toggle';

function initials(user: User): string {
  const words = (user.name.trim() || user.email).split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (words[0].slice(0, 1) + last).toUpperCase();
}

/** Phones only. */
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

/** From 768px up: logo (the way to Dashboard), who is signed in, theme and Sign out. */
export function DesktopBar({ user }: { user: User }) {
  const sectionTo = useSectionTo();
  return (
    <header className="fixed inset-x-0 top-0 z-40 hidden h-16 items-center gap-3 border-b border-line bg-page px-4 md:flex">
      <Link
        to={sectionTo('/')}
        state={{ jump: true, focus: true }}
        aria-label="Quorum, go to Dashboard"
        className={cx(
          'flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl',
          interactive,
        )}
      >
        <span className="lg:hidden">
          <QuorumLogo variant="mark" size={32} />
        </span>
        <span className="hidden lg:block">
          <QuorumLogo variant="full" size={32} />
        </span>
      </Link>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <div className="min-w-0 text-right">
          <p className="truncate text-sm">{user.name || user.email}</p>
          <p className={cx(monoLabel, 'truncate text-ink-2')}>{user.roles.join(' · ')}</p>
        </div>
        <RoleSwitcher compact />
        <ThemeToggle compact className="hover:bg-ice" />
        <SignOutButton compact className="enabled:hover:bg-ice" />
      </div>
    </header>
  );
}
