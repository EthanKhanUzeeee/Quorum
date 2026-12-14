import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { writeEditLog } from "./edit-log-service.js";
import type { EditLogEditor } from "./edit-log-service.js";

export const projectStatuses = ["draft", "pre_event", "approved", "post_event", "cleared", "cancelled"] as const;
export type ProjectStatus = (typeof projectStatuses)[number];
export type Stage = "pre" | "post";
export type AuditStatus = "not_required" | "pending" | "audited" | "rejected";

export const preDocuments = {
  project_proposal: "Project proposal",
  budget_proposal: "Budget proposal",
  student_agreement: "Student Agreement Form",
} as const;
export const postDocuments = {
  liquidation_report: "Liquidation report",
  documentation_report: "Documentation report",
  evaluation: "Evaluation",
} as const;
const signatories = {
  president: "President",
  moderator: "Moderator",
  osa_coordinator: "OSA coordinator",
} as const;

export type DocType = keyof typeof preDocuments | keyof typeof postDocuments;
export type Signatory = keyof typeof signatories;

interface DocumentFact {
  docType: DocType;
  auditStatus: AuditStatus;
}

interface SignatureFact {
  package: Stage;
  signatory: Signatory;
}

export interface ProjectFacts {
  documents: readonly DocumentFact[]; // Latest version per slot
  signatures: readonly SignatureFact[];
  hasActiveReserve: boolean;
  hasConfirmedLiquidation: boolean;
  startPostEvent?: boolean;
}

export function computeChecklist(facts: ProjectFacts) {
  const documents = new Map(facts.documents.map((doc) => [doc.docType, doc.auditStatus]));
  const documentItems = (slots: typeof preDocuments | typeof postDocuments) =>
    Object.entries(slots).map(([slot, label]) => ({
      key: `doc:${slot}`, label, done: documents.has(slot as DocType),
    }));
  const signatureItems = (stage: Stage) =>
    Object.entries(signatories).map(([signatory, label]) => ({
      key: `sig:${stage}:${signatory}`,
      label: `${label} signature`,
      done: facts.signatures.some((signature) =>
        signature.package === stage && signature.signatory === signatory),
    }));

  return {
    pre: [
      ...documentItems(preDocuments),
      { key: "audit:budget_proposal", label: "Audit budget proposal", done: documents.get("budget_proposal") === "audited" },
      ...signatureItems("pre"),
    ],
    post: [
      ...documentItems(postDocuments),
      { key: "audit:liquidation_report", label: "Audit liquidation report", done: documents.get("liquidation_report") === "audited" },
      { key: "ledger:liquidation", label: "Confirm liquidation", done: facts.hasConfirmedLiquidation },
      ...signatureItems("post"),
    ],
  };
}

export function nextStatus(current: ProjectStatus, facts: ProjectFacts): ProjectStatus {
  switch (current) {
    case "draft":
      return facts.documents.length > 0 ? "pre_event" : current;
    case "pre_event":
      return facts.hasActiveReserve && computeChecklist(facts).pre.every((item) => item.done)
        ? "approved" : current;
    case "approved":
      return facts.startPostEvent || facts.documents.some((doc) => doc.docType in postDocuments)
        ? "post_event" : current;
    case "post_event":
      return computeChecklist(facts).post.every((item) => item.done) ? "cleared" : current;
    case "cancelled":
    case "cleared":
      return current;
  }
}

export const latestProjectDocuments = `
  SELECT DISTINCT ON (doc_type) * FROM documents
  WHERE project_id = $1 ORDER BY doc_type, version DESC`;

export const confirmedLiquidation = `EXISTS (
  SELECT 1 FROM extractions WHERE project_id = $1 AND kind = 'liquidation' AND status = 'confirmed'
)`;

export async function recomputeStatus(
  q: Db,
  projectId: number,
  editor: EditLogEditor,
  { startPostEvent = false }: { startPostEvent?: boolean } = {},
): Promise<ProjectStatus> {
  return q.tx(async (tx) => {
    const { rows: [project] } = await tx.query<{ status: ProjectStatus }>(
      "SELECT status FROM projects WHERE id = $1 FOR UPDATE",
      [projectId],
    );
    if (!project) throw new AppError(404, "NOT_FOUND", "Project not found");
    if (project.status === "cancelled" || project.status === "cleared") return project.status;

    const { rows: [facts] } = await tx.query<Omit<ProjectFacts, "startPostEvent">>(
      `SELECT
         COALESCE((SELECT json_agg(json_build_object('docType', doc_type, 'auditStatus', audit_status))
                   FROM (${latestProjectDocuments}) d), '[]'::json) AS documents,
         COALESCE((SELECT json_agg(json_build_object('package', package, 'signatory', signatory))
                   FROM signatures WHERE project_id = $1), '[]'::json) AS signatures,
         EXISTS (SELECT 1 FROM reserves WHERE project_id = $1 AND status = 'active') AS "hasActiveReserve",
         ${confirmedLiquidation} AS "hasConfirmedLiquidation"`,
      [projectId],
    );
    const next = nextStatus(project.status, { ...facts, startPostEvent });
    if (next !== project.status) {
      await tx.query("UPDATE projects SET status = $2, updated_at = now() WHERE id = $1", [projectId, next]);
      await writeEditLog(tx, projectId, editor, `STATUS · ${project.status} → ${next}`, {
        status: { from: project.status, to: next },
      });
    }
    return next;
  });
}
