import { Card } from '../../../components/card';
import { StatTile } from '../../../components/stat-tile';
import { cx, monoLabel } from '../../../components/styles';
import type { Stage } from '../../../lib/types';
import { formatPeso } from '../../../lib/money';
import type { ProjectDetail } from '../use-project';
import { ChecklistHero, CollapsedChecklist } from './checklist-card';
import { LedgerLinks } from './ledger-links';

function currentStage({ status, checklist }: ProjectDetail): Stage {
  if (status === 'post_event' || status === 'cleared') return 'post';
  // A cancelled project shows the stage it had reached.
  return status === 'cancelled' && checklist.post.some((item) => item.done) ? 'post' : 'pre';
}

export function OverviewTab({ project }: { project: ProjectDetail }) {
  const stage = currentStage(project);
  const other: Stage = stage === 'pre' ? 'post' : 'pre';
  const { reserve } = project;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
        <ChecklistHero stage={stage} items={project.checklist[stage]} />
        <CollapsedChecklist stage={other} items={project.checklist[other]} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {reserve && (
          <StatTile
            label="Reserve"
            value={<span className="tabular-nums">{formatPeso(reserve.amountCentavos)}</span>}
            sub={
              <span className={monoLabel}>
                {reserve.status === 'active' ? 'Active' : 'Released'}
              </span>
            }
          />
        )}
        <LedgerLinks projectId={project.id} count={project.ledgerEntryIds.length} />
        <Card className="flex flex-col gap-3">
          <h2 className={cx(monoLabel, 'text-ink/60')}>Description</h2>
          <p className="text-sm break-words whitespace-pre-wrap">
            {project.description || 'No description yet.'}
          </p>
        </Card>
      </div>
    </div>
  );
}
