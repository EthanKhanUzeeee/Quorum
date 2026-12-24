import { Outlet } from 'react-router';
import { useAuth } from '../lib/auth';
import { BottomNav } from './bottom-nav';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/** Right-side menu panel from 768px up, top bar and bottom nav below. Rendered inside RequireAuth. */
export function AppShell() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="min-h-dvh md:pr-70">
      <Sidebar user={user} />
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-7xl p-4 pb-[calc(72px+16px+env(safe-area-inset-bottom))] md:p-8">
        <Outlet />
      </main>
      <BottomNav user={user} />
    </div>
  );
}
