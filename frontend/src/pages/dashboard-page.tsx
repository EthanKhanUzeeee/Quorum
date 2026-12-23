import { InlineError } from '../components/inline-error';
import { Skeleton } from '../components/skeleton';
import { useDashboard } from '../features/dashboard/api';
import { DashboardGrid } from '../features/dashboard/dashboard-grid';
import { HomeTabs } from '../features/dashboard/home-tabs';
import { useIsPhone } from '../features/dashboard/use-is-phone';
import { useAuth } from '../lib/auth';
import { isOfficerLevel } from '../lib/permissions';

export function DashboardPage() {
  const { user } = useAuth();
  const phone = useIsPhone();
  const { data, isError, refetch } = useDashboard();

  return (
    <div className="flex flex-col gap-8 max-md:gap-4">
      {/* On phones the top bar already shows the title. */}
      <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">
        {phone ? 'Home' : 'Dashboard'}
      </h1>
      {isError && <InlineError what="Dashboard failed to load" onRetry={() => void refetch()} />}
      {data && user ? (
        phone ? (
          <HomeTabs data={data} user={user} />
        ) : (
          <DashboardGrid data={data} officer={isOfficerLevel(user)} />
        )
      ) : (
        !isError && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-12">
            <Skeleton shape="card" className="md:col-span-2 lg:col-span-8" />
            <Skeleton shape="card" className="md:col-span-2 lg:col-span-4" />
            <Skeleton shape="card" className="md:col-span-2 lg:col-span-7" />
            <Skeleton shape="card" className="md:col-span-2 lg:col-span-5" />
          </div>
        )
      )}
    </div>
  );
}
