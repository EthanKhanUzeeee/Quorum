import { useRef } from 'react';
import { QuorumLogo } from '../components/quorum-logo';
import { cx, monoLabel } from '../components/styles';
import { isAdmin } from '../lib/permissions';
import type { User } from '../lib/types';
import { navItems } from './nav-items';
import { NavWheel } from './nav-wheel';
import { SignOutButton } from './sign-out-button';
import { ThemeToggle } from './theme-toggle';

export function Sidebar({ user }: { user: User }) {
  const panelRef = useRef<HTMLElement>(null);
  const items = navItems.filter((item) => !item.adminOnly || isAdmin(user));
  return (
    <aside
      ref={panelRef}
      aria-label="Sidebar"
      className="fixed inset-y-0 right-0 hidden w-70 flex-col gap-4 overflow-x-hidden overflow-y-auto border-l border-line bg-sidebar py-4 text-ink md:flex"
    >
      <QuorumLogo variant="full" size={32} className="px-8 pt-2" />
      <NavWheel items={items} panelRef={panelRef} />
      <div className="flex flex-col gap-2 px-4">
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
