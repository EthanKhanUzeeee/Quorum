import { useSearchParams } from 'react-router';
import { PillTabs, type PillTab } from '../../components/pill-tabs';
import type { User } from '../../lib/types';
import type { DashboardData } from './api';
import { BalanceTile } from './balance-tile';
import { needsMyAction } from './needs-action';
import { NoCurrentTerm } from './no-current-term';
import { MyProjectItem, UpdateCard } from './project-items';
import { RecentEntries } from './recent-entries';

type TabId = 'updates' | 'ledger' | 'projects';

const tabs: PillTab<TabId>[] = [
  { id: 'updates', label: 'Updates' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'projects', label: 'Projects' },
];

/** My projects and the upcoming ones as one list by date, undated last, each project once. */
function updates({ myProjects, upcoming }: DashboardData) {
  const byId = new Map([...myProjects, ...upcoming].map((project) => [project.id, project]));
  return [...byId.values()].sort((a, b) =>
    (a.startsOn ?? '9999').localeCompare(b.startsOn ?? '9999'),
  );
}

export function HomeTabs({ data, user }: { data: DashboardData; user: User }) {
  // The tab lives in the URL so that coming back from a project keeps it.
  const [params, setParams] = useSearchParams();
  const tab = tabs.find(({ id }) => id === params.get('tab'))?.id ?? 'updates';
  const projects = updates(data);

  return (
    <div className="flex flex-col gap-4">
      <PillTabs
        tabs={tabs}
        value={tab}
        onChange={(id) => setParams({ tab: id }, { replace: true })}
        label="Home sections"
      />
      <div
        role="tabpanel"
        aria-label={tabs.find(({ id }) => id === tab)?.label}
        className="flex flex-col gap-3"
      >
        {tab === 'updates' && (
          <>
            {!data.currentTerm && <NoCurrentTerm />}
            {projects.map((project) => (
              <UpdateCard
                key={project.id}
                project={project}
                urgent={needsMyAction(user, project)}
              />
            ))}
            {projects.length === 0 && data.currentTerm && (
              <p className="py-8 text-center text-base text-ink/70">Nothing coming up.</p>
            )}
          </>
        )}
        {tab === 'ledger' && (
          <>
            <BalanceTile summary={data.summary} />
            <RecentEntries entries={data.recentEntries} />
          </>
        )}
        {tab === 'projects' &&
          (data.myProjects.length > 0 ? (
            data.myProjects.map((project) => <MyProjectItem key={project.id} project={project} />)
          ) : (
            <p className="py-8 text-center text-base text-ink/70">No projects assigned to you.</p>
          ))}
      </div>
    </div>
  );
}
