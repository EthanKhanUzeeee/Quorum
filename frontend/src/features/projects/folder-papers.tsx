import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { InlineError } from '../../components/inline-error';
import { cx } from '../../components/styles';
import type { Document as ProjectDocument, DocType } from '../../lib/types';
import type { ProjectWithFiles } from '../project/documents/types';
import { useProject } from '../project/use-project';
import { OPEN_TOP, PAPER_STRIP } from './folder-geometry';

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
/** How far below the folder's top a sheet starts, out of sight behind its front. */
const TUCKED = 36;

export type FolderPapersProps = {
  projectId: number;
  title: string;
  /** The folder is shutting and the sheets go back in. */
  closing: boolean;
};

/** The open folder's documents: six sheets, one behind the other, coming up out of it. */
export function FolderPapers({ projectId, title, closing }: FolderPapersProps) {
  const project = useProject(projectId);
  const documents = (project.data as ProjectWithFiles | undefined)?.documents;
  if (project.isError || !documents) {
    return (
      <div className="absolute inset-x-3 text-center" style={{ top: OPEN_TOP - 96 }}>
        {project.isError ? (
          <InlineError what="Documents failed to load" onRetry={() => void project.refetch()} />
        ) : (
          <p role="status" className="text-sm text-white">
            Loading documents
          </p>
        )}
      </div>
    );
  }

  return (
    <ul
      aria-label={`Documents of ${title}`}
      className="absolute inset-x-3"
      style={{ top: OPEN_TOP - slots.length * PAPER_STRIP }}
    >
      {slots.map(({ stage, type, name }, index) => {
        const file = (documents[stage] as Record<string, ProjectDocument | null>)[type];
        const label = status(file);
        const sheet = label === 'Approved' || label === 'Submitted';
        // The front sheet goes back first.
        const turn = closing ? slots.length - 1 - index : index;
        return (
          <li
            key={type}
            className={cx(
              'absolute inset-x-0 flex items-start justify-between gap-2 rounded-xl px-3 pt-px font-folder text-xs leading-5',
              closing ? 'folder-paper-out' : 'folder-paper',
              sheet
                ? 'border border-[#cfcfcf] bg-[#F4F0E8] text-[#0A0A0A]'
                : 'border border-dashed border-[#888888] bg-[#121212] text-white',
            )}
            style={
              {
                top: index * PAPER_STRIP,
                height: SHEET_HEIGHT,
                '--paper-delay': `${(closing ? 0 : 80) + turn * 40}ms`,
                '--paper-from': `${(slots.length - index) * PAPER_STRIP + TUCKED}px`,
              } as CSSProperties
            }
          >
            <span className="min-w-0 truncate font-medium">{name}</span>
            <span className="flex shrink-0 items-center gap-1">
              {label}
              {sheet && <Check aria-hidden size={16} strokeWidth={3} className="text-[#FF5300]" />}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
