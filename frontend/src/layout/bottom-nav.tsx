import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { Drawer } from '../components/drawer';
import { cx, interactive } from '../components/styles';
import { isAdmin } from '../lib/permissions';
import type { User } from '../lib/types';
import { navItems } from './nav-items';
import { RoleSwitcher } from './role-switcher';
import { SignOutButton } from './sign-out-button';
import { ThemeToggle } from './theme-toggle';

const tab = 'flex flex-1 flex-col items-center justify-center gap-1 text-xs';
const idle = 'text-ink-2 hover:bg-ice';

export function BottomNav({ user }: { user: User }) {
  const { pathname } = useLocation();
  // Remembering where the sheet was opened closes it when the route changes, e.g. on Back.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt === pathname;
  const close = () => setOpenedAt(null);

  const moreItems = navItems.filter((item) => !item.primary && (!item.adminOnly || isAdmin(user)));
  const moreActive = moreItems.some((item) => pathname.startsWith(item.to));

  return (
    <>
      <nav
        aria-label="Bottom"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(72px+env(safe-area-inset-bottom))] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {navItems
          .filter((item) => item.primary)
          .map(({ to, shortLabel, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => cx(tab, interactive, isActive ? 'text-blue' : idle)}
            >
              <Icon aria-hidden size={24} strokeWidth={1.5} />
              {shortLabel}
            </NavLink>
          ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpenedAt(pathname)}
          className={cx(tab, interactive, moreActive ? 'text-blue' : idle)}
        >
          <Ellipsis aria-hidden size={24} strokeWidth={1.5} />
          More
        </button>
      </nav>
      <Drawer open={open} onClose={close} title="More">
        <div className="flex flex-col gap-1">
          {moreItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={close}
              className={({ isActive }) =>
                cx(
                  'flex h-11 shrink-0 items-center gap-3 rounded-xl px-4 hover:bg-ice',
                  interactive,
                  isActive && 'bg-ice',
                )
              }
            >
              <Icon aria-hidden size={24} strokeWidth={1.5} />
              {label}
            </NavLink>
          ))}
          <div className="mt-2 border-t border-line pt-2">
            <RoleSwitcher className="mb-1 justify-between px-4" />
            <ThemeToggle className="hover:bg-ice" />
            <SignOutButton className="enabled:hover:bg-ice" />
          </div>
        </div>
      </Drawer>
    </>
  );
}
