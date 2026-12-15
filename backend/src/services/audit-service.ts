import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { listDocumentHistory, requireDocumentEditor } from "./documents-service.js";
import { writeEditLog } from "./edit-log-service.js";
import { recomputeStatus } from "./project-status.js";
import type { AuditStatus, DocType } from "./project-status.js";
import { holdReserve } from "./reserves-service.js";
import type { User } from "./users-service.js";

interface AuditInput {
  decision: "audited" | "rejected";
  note?: string;
  reserveCentavos?: number;
}

export async function auditDocument(db: Db, id: number, actor: User, input: AuditInput) {
  return db.tx(async (tx) => {
    const { rows: [target] } = await tx.query<{ projectId: number }>(
      'SELECT project_id AS "projectId" FROM documents WHERE id = $1', [id],
    );
    if (!target) throw new AppError(404, "NOT_FOUND", "Document not found");

    // Acquire the same project lock as uploads, signatures, and liquidation confirmation.
    const { projectId } = target;
    const { status } = await requireDocumentEditor(tx, projectId, actor, true);
    const { rows: [document] } = await tx.query<{
      docType: DocType;
      auditStatus: AuditStatus;
      latest: boolean;
    }>(
      `SELECT d.doc_type AS "docType", d.audit_status AS "auditStatus",
              NOT EXISTS (
                SELECT 1 FROM documents newer
                WHERE newer.project_id = d.project_id AND newer.doc_type = d.doc_type AND newer.version > d.version
              ) AS latest
       FROM documents d WHERE d.id = $1`,
      [id],
    );
    if (!document.latest) throw new AppError(409, "CONFLICT", "Only the latest version can be audited");
    if (document.auditStatus === "not_required") {
      throw new AppError(400, "VALIDATION", "This document does not require an audit");
    }
    if (status === "cancelled") throw new AppError(409, "CONFLICT", "Cancelled projects cannot be audited");
    // A signature lock alone must not stop a rejection: signing order is free.
    if (document.auditStatus === "audited" && input.decision === "rejected") {
      throw new AppError(409, "CONFLICT", "An audited document cannot be rejected; upload a new version");
    }

    const { decision, note = "", reserveCentavos } = input;
    const approved = decision === "audited";
    if (approved && document.docType === "budget_proposal") {
      if (reserveCentavos === undefined) {
        throw new AppError(400, "VALIDATION", "reserveCentavos is required when auditing a budget proposal");
      }
      await holdReserve(tx, projectId, id, reserveCentavos);
    }
    await tx.query(
      `UPDATE documents
       SET audit_status = $2, audit_note = $3, locked = locked OR $4,
           audited_by = CASE WHEN $4 THEN $5::int END, audited_at = CASE WHEN $4 THEN now() END
       WHERE id = $1`,
      [id, decision, note, approved, actor.id],
    );
    await writeEditLog(tx, projectId, actor, `AUDIT · ${document.docType}`, {
      auditStatus: { from: document.auditStatus, to: decision },
    });
    await recomputeStatus(tx, projectId, actor);
    const [latest] = await listDocumentHistory(tx, projectId, actor, document.docType);
    return latest;
  });
}
