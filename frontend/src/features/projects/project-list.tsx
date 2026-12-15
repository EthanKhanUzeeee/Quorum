import { EmptyState } from '../../components/empty-state';
import { InlineError } from '../../components/inline-error';
import { Skeleton } from '../../components/skeleton';
import { cx, interactive } from '../../components/styles';
import { PAGE_SIZE, type useProjects } from './api';
import { useProjectFilters } from './filters';
import { ProjectCard } from './project-card';

const grid = 'grid gap-4 md:grid-cols-2 xl:grid-cols-3';

function Pages({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (n: number) => void;
}) {
  return (
    <nav aria-label="Pages" className="flex flex-wrap justify-center gap-2 tabular-nums">
      {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
        <button
          key={number}
          type="button"
          aria-label={`Page ${number}`}
          aria-current={number === page ? 'page' : undefined}
          onClick={() => onPage(number)}
          className={cx(
            'h-11 min-w-11 rounded-full px-3 text-sm',
            number === page
              ? 'bg-blue text-on-accent enabled:hover:bg-blue-strong'
              : 'text-ink enabled:hover:bg-ice',
            interactive,
          )}
        >
          {number}
        </button>
      ))}
    </nav>
  );
}

export type ProjectListProps = {
  projects: ReturnType<typeof useProjects>;
  /** Left out for members, who cannot create projects. */
  onNewProject?: () => void;
};

export function ProjectList({ projects, onNewProject }: ProjectListProps) {
  const { filters, setFilter } = useProjectFilters();

  if (projects.isError) {
    return <InlineError what="Projects failed to load" onRetry={() => void projects.refetch()} />;
  }
  if (!projects.data) {
    return (
      <div className={grid}>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} shape="card" />
        ))}
      </div>
    );
  }

  const { items, total } = projects.data;
  const pages = Math.ceil(total / PAGE_SIZE);
  const narrowed = filters.status !== 'all' || filters.q.trim() !== '' || filters.mine;
  let emptyMessage = 'No projects in this term';
  if (total > 0) emptyMessage = 'No projects on this page';
  else if (narrowed) emptyMessage = 'No projects match these filters';
  else if (filters.termId === 'all') emptyMessage = 'No projects yet';

  return (
    <div className="flex flex-col gap-6">
      {items.length === 0 ? (
        <EmptyState
          message={emptyMessage}
          actionLabel={onNewProject && 'New project'}
          onAction={onNewProject}
        />
      ) : (
        <ul className={grid}>
          {items.map((project) => (
            <li key={project.id} className="min-w-0">
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      )}
      {/* A hand-typed page past the end still needs a way back. */}
      {(pages > 1 || (items.length === 0 && total > 0)) && (
        <Pages page={filters.page} pages={pages} onPage={(n) => setFilter('page', String(n))} />
      )}
    </div>
  );
}
