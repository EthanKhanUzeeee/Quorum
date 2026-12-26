// Copy of "Shared types" in .work/api-contract.md. Change the contract first, then this file.

export type Role = 'admin' | 'treasurer' | 'officer' | 'member';

export type User = {
  id: number;
  email: string;
  name: string;
  roles: Role[];
  joinedTermId: number | null;
  active: boolean;
  lastLoginAt: string | null;
  /** True only for emails the server lists in ROLE_SWITCH_EMAILS. */
  canSwitchRole: boolean;
};

export type UserRef = { id: number; name: string; email: string };

export type Term = {
  id: number;
  label: string;
  startsOn: string | null;
  endsOn: string | null;
  isCurrent: boolean;
};

export type ProjectStatus =
  'draft' | 'pre_event' | 'approved' | 'post_event' | 'cleared' | 'cancelled';

export type Stage = 'pre' | 'post';

export type DocType =
  // pre
  | 'project_proposal'
  | 'budget_proposal'
  | 'student_agreement'
  // post
  | 'liquidation_report'
  | 'documentation_report'
  | 'evaluation';

export type AuditStatus = 'not_required' | 'pending' | 'audited' | 'rejected';

export type Signatory = 'president' | 'moderator' | 'osa_coordinator';

/** url = /api/files/:id */
export type FileRef = { id: string; name: string; mime: string; sizeBytes: number; url: string };

export type ProjectCard = {
  id: number;
  title: string;
  term: Term;
  venue: string;
  startsOn: string | null;
  endsOn: string | null;
  status: ProjectStatus;
  head: UserRef | null;
  coHead: UserRef | null;
  progress: {
    preDocs: number;
    preDocsTotal: 3;
    postDocs: number;
    postDocsTotal: 3;
    signaturesPre: number;
    signaturesPost: number;
  };
};

export type Document = {
  id: number;
  projectId: number;
  stage: Stage;
  docType: DocType;
  version: number;
  file: FileRef | null; // null when hidden
  uploadedBy: UserRef;
  uploadedAt: string;
  auditStatus: AuditStatus;
  auditedBy: UserRef | null;
  auditedAt: string | null;
  auditNote: string;
  locked: boolean;
  superseded: boolean;
};

export type Signature = {
  package: Stage;
  signatory: Signatory;
  signedOn: string;
  photo: FileRef | null;
  loggedBy: UserRef;
  loggedAt: string;
};

export type Reserve = {
  amountCentavos: number;
  status: 'active' | 'released';
  createdAt: string;
  releasedAt: string | null;
  releasedReason: 'liquidated' | 'cancelled' | null;
};

export type ChecklistItem = { key: string; label: string; done: boolean };

export type EditLog = {
  id: number;
  editorName: string;
  note: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  createdAt: string;
};

export type LedgerCategory =
  | 'opening_balance'
  | 'dues'
  | 'fundraising'
  | 'grant'
  | 'participant_counterpart'
  | 'sponsorship'
  | 'returned_cash'
  | 'project_expense'
  | 'equipment'
  | 'fees'
  | 'reversal'
  | 'other';

export type LedgerEntry = {
  id: number;
  entryType: 'addition' | 'deduction';
  amountCentavos: number;
  category: LedgerCategory;
  description: string;
  occurredOn: string;
  project: { id: number; title: string } | null;
  lineCount: number;
  hasReceipt: boolean;
  balanceBeforeCentavos: number;
  balanceAfterCentavos: number;
  reversesEntryId: number | null;
  reversedByEntryId: number | null;
  confirmedBy: UserRef;
  confirmedAt: string;
};

export type LedgerLine = {
  position: number;
  particular: string;
  quantity: string; // "2.00"
  unitPriceCentavos: number;
  amountCentavos: number;
  receipt: FileRef | null;
};

export type ExtractionRow = {
  type: 'funding' | 'expense' | 'returned';
  particular: string;
  category: LedgerCategory;
  quantity: string;
  unitPriceCentavos: number;
  amountCentavos: number;
};

export type Extraction = {
  id: number;
  projectId: number;
  documentId: number | null;
  kind: 'budget' | 'liquidation';
  status: 'draft' | 'confirmed' | 'discarded';
  rows: ExtractionRow[];
  warnings: string[];
  totals: { fundingCentavos: number; expenseCentavos: number; returnedCentavos: number };
  createdBy: UserRef;
  createdAt: string;
  confirmedBy: UserRef | null;
  confirmedAt: string | null;
};
