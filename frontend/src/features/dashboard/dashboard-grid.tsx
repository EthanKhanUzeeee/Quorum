import { Link } from 'react-router';
import { StatTile } from '../../components/stat-tile';
import { cx, interactive, monoLabel } from '../../components/styles';
import { useSectionTo } from '../../lib/section';
import type { DashboardData } from './api';
import { BalanceTile } from './balance-tile';
import { MyProjectItem, UpcomingRow } from './project-items';
import { RecentEntries } from './recent-entries';
import { TermTile } from './term-tile';
import { Tile } from './tile';

/** Two columns from 768px, twelve from 1024px. */
export function DashboardGrid({ data, officer }: { data: DashboardData; officer: boolean }) {
  const sectionTo = useSectionTo();
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-12">
      <BalanceTile summary={data.summary} className="col-span-2 lg:col-span-8" />
      <TermTile
        term={data.currentTerm}
        counts={data.projectsByStatus}
        className="col-span-2 lg:col-span-4"
      />
      {officer && (
        <>
          <Link
            to={sectionTo('/compliance')}
            className={cx(
              'flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-surface p-4 shadow-card hover:bg-ice md:p-6 lg:col-span-6',
              interactive,
            )}
          >
            <span className={cx(monoLabel, 'text-ink-3')}>To audit</span>
            <span className="font-display text-[32px] font-bold tracking-[-0.03em] tabular-nums">
              {data.toAuditCount}
            </span>
          </Link>
          <StatTile
            label="Missing signatures"
            value={data.missingSignatures}
            className="min-w-0 lg:col-span-6"
          />
        </>
      )}
      <RecentEntries entries={data.recentEntries} className="col-span-2 lg:col-span-7" />
      <Tile title="My projects" className="col-span-1 lg:col-span-5">
        {data.myProjects.length > 0 ? (
          <div className="flex flex-col gap-3">
            {data.myProjects.map((project) => (
              <MyProjectItem key={project.id} project={project} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-2">No projects assigned to you.</p>
        )}
      </Tile>
      <Tile title="Upcoming" className="col-span-1 lg:col-span-12">
        {data.upcoming.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line">
            {data.upcoming.map((project) => (
              <li key={project.id}>
                <UpcomingRow project={project} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">Nothing coming up.</p>
        )}
      </Tile>
    </div>
  );
}
