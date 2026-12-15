import type {
  DocType,
  Document as ProjectDocument,
  Extraction,
  Signature,
} from '../../../lib/types';
import type { ProjectDetail } from '../use-project';

export type PreDocType = 'project_proposal' | 'budget_proposal' | 'student_agreement';
export type PostDocType = Exclude<DocType, PreDocType>;

/** The rest of the API's ProjectDetail: what the documents tab and the audit dialog read. */
export type ProjectWithFiles = ProjectDetail & {
  documents: {
    pre: Record<PreDocType, ProjectDocument | null>;
    post: Record<PostDocType, ProjectDocument | null>;
  };
  signatures: Signature[];
  extractions: Extraction[];
};
