import { ArrowLeft } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';
import { EmptyState } from '../components/empty-state';
import { InlineError } from '../components/inline-error';
import { Skeleton } from '../components/skeleton';
import { cx, interactive } from '../components/styles';
import { ProjectHeader } from '../features/project/overview/project-header';
import { ProjectTabs } from '../features/project/project-tabs';
import { useProject } from '../features/project/use-project';
import { ApiError } from '../lib/api';
import { useSectionTo } from '../lib/section';

export function ProjectPage() {
  const { projectId = '' } = useParams();
  const id = /^[1-9]\d*$/.test(projectId) ? Number(projectId) : null;
  const project = useProject(id);
  const sectionTo = useSectionTo();
  const fromFolder = (useLocation().state as { fromFolder?: boolean } | null)?.fromFolder;
  const missing =
    id === null || (project.error instanceof ApiError && project.error.status === 404);

  let body;
  if (missing) {
    body = <EmptyState message="Project not found" />;
  } else if (project.data) {
    // Keyed, so half typed notes or an open dialog never carry over to another project.
    body = (
      <div key={project.data.id} className="flex flex-col gap-8">
        <ProjectHeader project={project.data} />
        <ProjectTabs project={project.data} />
      </div>
    );
  } else if (project.isError) {
    body = <InlineError what="Project failed to load" onRetry={() => void project.refetch()} />;
  } else {
    body = <Skeleton shape="card" />;
  }

  return (
    <div className={cx('flex flex-col gap-4', fromFolder && 'page-enter')}>
      <Link
        to={sectionTo('/projects')}
        className={cx(
          'inline-flex min-h-11 items-center gap-2 self-start rounded-xl pr-3 text-sm text-blue hover:bg-ice',
          interactive,
        )}
      >
        <ArrowLeft aria-hidden size={20} strokeWidth={1.5} />
        Projects
      </Link>
      {body}
    </div>
  );
}
