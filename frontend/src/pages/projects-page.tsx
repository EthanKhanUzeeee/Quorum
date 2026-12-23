import { useState } from 'react';
import { Button } from '../components/button';
import { InlineError } from '../components/inline-error';
import { useTerms } from '../features/ledger/api';
import { useProjects } from '../features/projects/api';
import { useProjectFilters } from '../features/projects/filters';
import { NewProjectDialog } from '../features/projects/new-project-dialog';
import { ProjectFilters } from '../features/projects/project-filters';
import { ProjectList } from '../features/projects/project-list';
import { useAuth } from '../lib/auth';
import { isOfficerLevel } from '../lib/permissions';

export function ProjectsPage() {
  const { user } = useAuth();
  const { filters } = useProjectFilters();
  const terms = useTerms();
  const [creating, setCreating] = useState(false);

  // Without a choice in the URL the current term is shown, so its id has to load first.
  const current = terms.data?.find((term) => term.isCurrent);
  const defaultTerm = terms.data && (current ? String(current.id) : '');
  let termId: string | undefined = filters.termId || defaultTerm;
  if (termId === 'all') termId = '';

  const projects = useProjects(
    termId === undefined || (filters.mine && !user)
      ? null
      : {
          status: filters.status,
          q: filters.q,
          termId,
          headId: filters.mine && user ? user.id : null,
          page: filters.page,
        },
  );
  const openDialog = user && isOfficerLevel(user) ? () => setCreating(true) : undefined;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* On phones the top bar already shows the title. */}
        <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">
          Projects
        </h1>
        {openDialog && (
          <Button onClick={openDialog} className="ml-auto">
            New project
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <ProjectFilters terms={terms.data ?? []} termId={termId ?? ''} />
        {terms.isError && (
          <InlineError what="Terms failed to load" onRetry={() => void terms.refetch()} />
        )}
        {/* With no term to ask for, skeletons would spin forever. */}
        {!(terms.isError && termId === undefined) && (
          <ProjectList projects={projects} onNewProject={openDialog} />
        )}
      </div>
      {creating && <NewProjectDialog terms={terms.data ?? []} onClose={() => setCreating(false)} />}
    </div>
  );
}
