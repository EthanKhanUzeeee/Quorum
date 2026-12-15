import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/button';
import { EmptyState } from '../../../components/empty-state';
import { cx, interactive } from '../../../components/styles';
import type { ProjectWithFiles } from '../documents/types';
import { ExtractionView } from './extraction-view';
import { ReadFigures } from './read-figures';

const templates = [
  ['/api/templates/budget.xlsx', 'Download budget template'],
  ['/api/templates/liquidation.xlsx', 'Download liquidation template'],
];

export function FiguresTab({ project }: { project: ProjectWithFiles }) {
  const [reading, setReading] = useState(false);
  const canRead = project.canEdit || project.canAudit;
  // One blue action at a time: a draft waiting for the Treasurer comes first.
  const reviewWaiting = project.canAudit && project.extractions.some((e) => e.status === 'draft');

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {templates.map(([href, label]) => (
            <a
              key={href}
              href={href}
              download
              className={cx(
                'inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm text-blue hover:bg-ice',
                interactive,
              )}
            >
              <Download aria-hidden size={20} strokeWidth={1.5} className="text-ink" />
              {label}
            </a>
          ))}
        </div>
        <p className="text-sm text-ink/70">
          Fill in a template, upload it on the Documents tab, then read its figures here.
        </p>
      </div>

      {canRead &&
        (reading ? (
          <ReadFigures project={project} onClose={() => setReading(false)} />
        ) : (
          <Button
            variant={reviewWaiting ? 'secondary' : 'primary'}
            className="self-start"
            onClick={() => setReading(true)}
          >
            Read figures
          </Button>
        ))}

      {project.extractions.length === 0 ? (
        <EmptyState message="No figures yet." />
      ) : (
        project.extractions.map((extraction) => (
          <ExtractionView key={extraction.id} project={project} extraction={extraction} />
        ))
      )}
    </div>
  );
}
