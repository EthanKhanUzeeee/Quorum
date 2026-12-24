import { NavLink, useLocation } from 'react-router';
import { QuorumLogo } from '../components/quorum-logo';
import { cx, interactive, monoLabel } from '../components/styles';
import { isAdmin } from '../lib/permissions';
import { useSectionTo } from '../lib/section';
import type { User } from '../lib/types';
import { navItems, pageTitle } from './nav-items';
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

/** From 768px up: logo, page tabs, who is signed in, theme and Sign out. */
export function DesktopBar({ user }: { user: User }) {
  const sectionTo = useSectionTo();
  const items = navItems.filter((item) => !item.adminOnly || isAdmin(user));
  return (
    <header className="fixed inset-x-0 top-0 z-40 hidden h-16 items-center gap-3 border-b border-line bg-page px-4 md:flex">
      <span className="shrink-0 lg:hidden">
        <QuorumLogo variant="mark" size={32} />
      </span>
      <span className="hidden shrink-0 lg:block">
        <QuorumLogo variant="full" size={32} />
      </span>
      <nav aria-label="Main" className="flex shrink-0 gap-1">
        {items.map(({ to, label }) => (
          <NavLink
            key={to}
            to={sectionTo(to)}
            state={{ jump: true, focus: true }}
            end={to === '/'}
            className={({ isActive }) =>
              cx(
                'flex h-11 items-center rounded-full px-2 text-sm lg:px-4',
                interactive,
                isActive ? 'bg-blue font-semibold text-on-accent' : 'text-ink-2 hover:bg-ice',
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <div className="min-w-0 text-right">
          <p className="truncate text-sm">{user.name || user.email}</p>
          <p className={cx(monoLabel, 'truncate text-ink-2')}>{user.roles.join(' · ')}</p>
        </div>
        <ThemeToggle compact className="hover:bg-ice" />
        <SignOutButton compact className="enabled:hover:bg-ice" />
      </div>
    </header>
  );
}
