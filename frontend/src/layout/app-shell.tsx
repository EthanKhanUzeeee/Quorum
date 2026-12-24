import { Outlet } from 'react-router';
import { useAuth } from '../lib/auth';
import { SectionStoreContext, useSectionStore } from '../lib/section';
import { BottomNav } from './bottom-nav';
import { Sidebar } from './sidebar';
import { DesktopBar, TopBar } from './top-bar';

/**
 * Top bar and hidden menu wheel from 768px up, top bar and bottom nav below. Rendered inside
 * RequireAuth.
 */
export function AppShell() {
  const { user } = useAuth();
  const store = useSectionStore();
  if (!user) return null;
  return (
    <SectionStoreContext value={store}>
      <div className="min-h-dvh md:pt-16">
        <DesktopBar user={user} />
        <TopBar user={user} />
        {/* The side padding keeps content clear of the 48px of menu wheel showing. */}
        <main className="mx-auto w-full max-w-7xl p-4 pb-[calc(72px+16px+env(safe-area-inset-bottom))] md:p-8 md:px-12">
          <Outlet />
        </main>
        <Sidebar user={user} />
        <BottomNav user={user} />
      </div>
    </SectionStoreContext>
  );
}
