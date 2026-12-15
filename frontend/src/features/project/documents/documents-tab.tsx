import { useId, type ReactNode } from 'react';
import { cx, monoLabel } from '../../../components/styles';
import { SignaturesPanel } from '../signatures/signatures-panel';
import { DocumentSlot } from './document-slot';
import type { PostDocType, PreDocType, ProjectWithFiles } from './types';

const preSlots: [PreDocType, string][] = [
  ['project_proposal', 'Project Proposal'],
  ['budget_proposal', 'Budget Proposal'],
  ['student_agreement', 'Student Agreement Form'],
];

const postSlots: [PostDocType, string][] = [
  ['liquidation_report', 'Liquidation Report'],
  ['documentation_report', 'Documentation Report'],
  ['evaluation', 'Evaluation'],
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className={cx(monoLabel, 'text-ink/60')}>
        {title}
      </h2>
      {children}
    </section>
  );
}

const grid = 'grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3';

export function DocumentsTab({ project }: { project: ProjectWithFiles }) {
  return (
    <div className="flex flex-col gap-8">
      <Group title="Pre-event">
        <div className={grid}>
          {preSlots.map(([docType, label]) => (
            <DocumentSlot
              key={docType}
              project={project}
              stage="pre"
              docType={docType}
              label={label}
              document={project.documents.pre[docType]}
            />
          ))}
        </div>
        <SignaturesPanel project={project} stage="pre" title="Pre-event signatures" />
      </Group>
      <Group title="Post-event">
        <div className={grid}>
          {postSlots.map(([docType, label]) => (
            <DocumentSlot
              key={docType}
              project={project}
              stage="post"
              docType={docType}
              label={label}
              document={project.documents.post[docType]}
            />
          ))}
        </div>
        <SignaturesPanel project={project} stage="post" title="Liquidation Report signatures" />
      </Group>
    </div>
  );
}
