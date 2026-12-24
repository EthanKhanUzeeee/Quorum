import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cx } from '../../components/styles';
import type { Document as ProjectDocument, DocType } from '../../lib/types';
import type { ProjectWithFiles } from '../project/documents/types';
import { useProject } from '../project/use-project';
import { PAPER_STRIP } from './folder-geometry';

const slots: { stage: 'pre' | 'post'; type: DocType; name: string }[] = [
  { stage: 'pre', type: 'project_proposal', name: 'Project Proposal' },
  { stage: 'pre', type: 'budget_proposal', name: 'Budget Proposal' },
  { stage: 'pre', type: 'student_agreement', name: 'Student Agreement' },
  { stage: 'post', type: 'liquidation_report', name: 'Liquidation Report' },
  { stage: 'post', type: 'documentation_report', name: 'Documentation Report' },
  { stage: 'post', type: 'evaluation', name: 'Evaluation' },
];

function status(file: ProjectDocument | null): string {
  if (!file) return 'Missing';
  if (file.auditStatus === 'audited') return 'Approved';
  return file.auditStatus === 'rejected' ? 'Rejected' : 'Submitted';
}

/** Each sheet is tall enough for its foot to stay behind the folder front. */
const SHEET_HEIGHT = 150;
/** How far below the folder's top a sheet starts, down inside the folder. */
const TUCKED = 36;

/** The papers start to rise while the cover is still swinging. */
const FIRST_RISE_MS = 600;

export type FolderPapersProps = {
  projectId: number;
  title: string;
};

/** The open folder's documents: six sheets, one behind the other, coming up out of it. */
export function FolderPapers({ projectId, title }: FolderPapersProps) {
  // The sheets rise on time even before the statuses load; they fill in when they do.
  const project = useProject(projectId);
  const documents = (project.data as ProjectWithFiles | undefined)?.documents;

  return (
    <ul
      aria-label={`Documents of ${title}`}
      className="pointer-events-none absolute inset-x-3 z-[1] font-folder"
      style={{ top: -slots.length * PAPER_STRIP }}
    >
      {slots.map(({ stage, type, name }, index) => {
        const file =
          documents && (documents[stage] as Record<string, ProjectDocument | null>)[type];
        const label = file === undefined ? '' : status(file);
        const sheet = label !== 'Missing' && label !== 'Rejected';
        return (
          <li
            key={type}
            className={cx(
              'folder-paper absolute inset-x-0 flex items-start justify-between gap-2 rounded-xl px-3 pt-px text-xs leading-5',
              sheet
                ? 'border border-[#cfcfcf] bg-[#F4F0E8] text-[#0A0A0A]'
                : 'border border-dashed border-[#888888] bg-[#121212] text-white',
            )}
            style={
              {
                top: index * PAPER_STRIP,
                height: SHEET_HEIGHT,
                '--paper-delay': `${FIRST_RISE_MS + index * 40}ms`,
                '--paper-from': `${(slots.length - index) * PAPER_STRIP + TUCKED}px`,
              } as CSSProperties
            }
          >
            <span className="min-w-0 truncate font-medium">{name}</span>
            <span className="flex shrink-0 items-center gap-1">
              {label}
              {sheet && label && (
                <Check aria-hidden size={16} strokeWidth={3} className="text-[#FF5300]" />
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
