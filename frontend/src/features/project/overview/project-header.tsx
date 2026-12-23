import { useState } from 'react';
import { Button } from '../../../components/button';
import { StatusDot } from '../../../components/status-dot';
import { cx, monoLabel } from '../../../components/styles';
import { useAuth } from '../../../lib/auth';
import { isOfficerLevel } from '../../../lib/permissions';
import { formatDate } from '../../ledger/format';
import { useStartPostEvent, type ProjectDetail } from '../use-project';
import { AssignHeadsDialog } from './assign-heads-dialog';
import { CancelProjectDialog } from './cancel-project-dialog';
import { EditDetailsDialog } from './edit-details-dialog';
import { SaveError } from './save-error';

function dateRange(startsOn: string | null, endsOn: string | null): string {
  const dates = [...new Set([startsOn, endsOn])].filter((date) => date !== null);
  return dates.length > 0 ? dates.map(formatDate).join(' – ') : 'No dates';
}

export function ProjectHeader({ project }: { project: ProjectDetail }) {
  const { user } = useAuth();
  const start = useStartPostEvent(project.id);
  const [dialog, setDialog] = useState<'details' | 'heads' | 'cancel' | null>(null);
  const close = () => setDialog(null);

  // The server refuses changes to a cancelled project, so none are offered.
  const open = project.status !== 'cancelled';
  const canEdit = open && project.canEdit;
  const officer = open && user !== null && isOfficerLevel(user);
  const canCancel = officer && project.status !== 'cleared';
  const canStart = canEdit && project.status === 'approved';

  const facts = [
    ['Term', project.term.label],
    ['Venue', project.venue || 'No venue'],
    ['Dates', dateRange(project.startsOn, project.endsOn)],
    ['Head', project.head?.name ?? 'No head yet'],
    ['Co-head', project.coHead?.name ?? 'None'],
  ];

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] break-words text-navy">
          {project.title}
        </h1>
        <StatusDot status={project.status} />
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {facts.map(([term, value]) => (
          <div key={term} className="flex min-w-0 flex-col gap-1">
            <dt className={cx(monoLabel, 'text-ink-3')}>{term}</dt>
            <dd className="text-sm break-words tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {(canEdit || officer) && (
        <div className="flex flex-wrap gap-2">
          {canStart && (
            <Button busy={start.isPending} onClick={() => start.mutate(undefined)}>
              Start post-event
            </Button>
          )}
          {canEdit && (
            <Button variant="secondary" onClick={() => setDialog('details')}>
              Edit details
            </Button>
          )}
          {officer && (
            <Button variant="secondary" onClick={() => setDialog('heads')}>
              Assign heads
            </Button>
          )}
          {canCancel && (
            <Button variant="ghost" onClick={() => setDialog('cancel')}>
              Cancel project
            </Button>
          )}
        </div>
      )}
      {/* Outside the actions, so the reason stays when the refreshed project hides the button. */}
      <SaveError what="Post-event not started" error={start.error} />
      {dialog === 'details' && <EditDetailsDialog project={project} onClose={close} />}
      {dialog === 'heads' && <AssignHeadsDialog project={project} onClose={close} />}
      {dialog === 'cancel' && <CancelProjectDialog projectId={project.id} onClose={close} />}
    </header>
  );
}
