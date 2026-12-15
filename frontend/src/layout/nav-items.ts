import { BookOpen, ClipboardCheck, Folder, House, Settings, type LucideIcon } from 'lucide-react';

export type NavItem = {
  to: string;
  label: string;
  /** Used by the bottom nav and top bar on phones. */
  shortLabel: string;
  icon: LucideIcon;
  /** Phones show only the primary items in the bottom nav; the rest sit under More. */
  primary: boolean;
  adminOnly: boolean;
};

function item(
  to: string,
  label: string,
  icon: LucideIcon,
  options: Partial<Pick<NavItem, 'shortLabel' | 'primary' | 'adminOnly'>> = {},
): NavItem {
  return { to, label, icon, shortLabel: label, primary: false, adminOnly: false, ...options };
}

export const navItems: NavItem[] = [
  item('/', 'Dashboard', House, { shortLabel: 'Home', primary: true }),
  item('/ledger', 'Ledger', BookOpen, { primary: true }),
  item('/projects', 'Projects', Folder, { primary: true }),
  item('/compliance', 'Compliance', ClipboardCheck),
  item('/admin', 'Admin', Settings, { adminOnly: true }),
];

export function pageTitle(pathname: string): string {
  const section = `/${pathname.split('/')[1] ?? ''}`;
  return navItems.find((navItem) => navItem.to === section)?.shortLabel ?? 'Not found';
}
