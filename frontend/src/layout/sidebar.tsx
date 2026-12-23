import { NavLink } from 'react-router';
import { QuorumLogo } from '../components/quorum-logo';
import { cx, interactive, monoLabel } from '../components/styles';
import { isAdmin } from '../lib/permissions';
import type { User } from '../lib/types';
import { navItems } from './nav-items';
import { SignOutButton } from './sign-out-button';
import { ThemeToggle } from './theme-toggle';

export function Sidebar({ user }: { user: User }) {
  const items = navItems.filter((item) => !item.adminOnly || isAdmin(user));
  return (
    <aside
      aria-label="Sidebar"
      className="fixed inset-y-0 left-0 hidden w-62 flex-col gap-8 overflow-y-auto bg-sidebar p-4 text-ink md:flex"
    >
      <QuorumLogo variant="full" size={32} className="px-4 pt-2" />
      <nav aria-label="Main" className="flex flex-col gap-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cx(
                'flex h-11 shrink-0 items-center gap-3 rounded-full px-4',
                interactive,
                isActive
                  ? 'border border-active-border bg-ice'
                  : 'border border-transparent hover:bg-ice',
              )
            }
          >
            <Icon aria-hidden size={24} strokeWidth={1.5} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-2">
        <div className="px-4">
          <p className="truncate text-sm">{user.name || user.email}</p>
          <p className={cx(monoLabel, 'text-ink-2')}>{user.roles.join(' · ')}</p>
        </div>
        <ThemeToggle className="hover:bg-ice" />
        <SignOutButton className="enabled:hover:bg-ice" />
      </div>
    </aside>
  );
}
