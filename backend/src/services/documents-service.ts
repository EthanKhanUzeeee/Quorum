import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { canEditProject, canReadFile } from "../lib/permissions.js";
import type { Storage } from "../storage/storage.js";
import { writeEditLog } from "./edit-log-service.js";
import { createFilesService } from "./files-service.js";
import type { FileRef } from "./files-service.js";
import { preDocuments, recomputeStatus } from "./project-status.js";
import type { AuditStatus, DocType, ProjectStatus, Stage } from "./project-status.js";
import type { User } from "./users-service.js";

type UserRef = Pick<User, "id" | "name" | "email">;

interface Document {
  id: number;
  projectId: number;
  stage: Stage;
  docType: DocType;
  version: number;
  file: FileRef | null;
  uploadedBy: UserRef;
  uploadedAt: string;
  auditStatus: AuditStatus;
  auditedBy: UserRef | null;
  auditedAt: string | null;
  auditNote: string;
  locked: boolean;
  superseded: boolean;
}

interface ProjectHeads {
  headId: number | null;
  coHeadId: number | null;
}

export async function requireDocumentEditor(db: Db, id: number, editor: User, lock = false) {
  const { rows: [project] } = await db.query<ProjectHeads & { status: ProjectStatus }>(
    `SELECT head_id AS "headId", co_head_id AS "coHeadId", status
     FROM projects WHERE id = $1 ${lock ? "FOR UPDATE" : ""}`,
    [id],
  );
  if (!project) throw new AppError(404, "NOT_FOUND", "Project not found");
  if (!canEditProject(editor, project)) {
    throw new AppError(403, "FORBIDDEN", "You cannot edit this project");
  }
  return project;
}

export async function uploadDocument(
  db: Db,
  storage: Storage,
  projectId: number,
  editor: User,
  docType: DocType,
  upload: Express.Multer.File | undefined,
): Promise<Document> {
  const stage = Object.hasOwn(preDocuments, docType) ? "pre" : "post";
  const auditStatus = docType === "budget_proposal" || docType === "liquidation_report"
    ? "pending" : "not_required";

  return db.tx(async (tx) => {
    // Serialize uploads and project status changes before reading the current version.
    const { status } = await requireDocumentEditor(tx, projectId, editor, true);
    if (status === "cancelled" || status === "cleared") {
      throw new AppError(409, "CONFLICT", "This project is closed to document uploads");
    }
    if (stage === "post" && status !== "approved" && status !== "post_event") {
      throw new AppError(409, "CONFLICT", "Post-event documents require an approved project");
    }

    const { rows: [previous] } = await tx.query<{ id: number; version: number }>(
      `SELECT id, version FROM documents WHERE project_id = $1 AND doc_type = $2
       ORDER BY version DESC LIMIT 1`,
      [projectId, docType],
    );
    const version = (previous?.version ?? 0) + 1;
    const file = await createFilesService(tx, storage).saveUpload(editor, upload);
    const { rows: [created] } = await tx.query<{ id: number; uploadedAt: Date; locked: boolean }>(
      `INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status, locked)
       VALUES ($1, $2, $3, $4, $5, $6, $7,
         ($2 = 'pre' OR $3 = 'liquidation_report') AND
         (SELECT count(*) = 3 FROM signatures WHERE project_id = $1 AND package = $2))
       ON CONFLICT (project_id, doc_type, version) DO NOTHING
       RETURNING id, uploaded_at AS "uploadedAt", locked`,
      [projectId, stage, docType, version, file.id, editor.id, auditStatus],
    );
    if (!created) throw new AppError(409, "CONFLICT", "A document version was uploaded concurrently");
    if (previous) {
      await tx.query("UPDATE documents SET superseded_at = now() WHERE id = $1", [previous.id]);
    }
    await writeEditLog(tx, projectId, editor, `UPLOAD · ${docType} v${version}`);
    await recomputeStatus(tx, projectId, editor);
    const { id, name, email } = editor;
    return {
      ...created, projectId, stage, docType, version, file,
      uploadedBy: { id, name, email }, uploadedAt: new Date(created.uploadedAt).toISOString(),
      auditStatus, auditedBy: null, auditedAt: null, auditNote: "", superseded: false,
    };
  });
}

export async function listDocumentHistory(db: Db, projectId: number, user: User, docType?: DocType) {
  const { rows } = await db.query<ProjectHeads & { document: Document | null }>(
    `SELECT p.head_id AS "headId", p.co_head_id AS "coHeadId",
            CASE WHEN d.id IS NOT NULL THEN json_build_object(
              'id', d.id, 'projectId', d.project_id, 'stage', d.stage, 'docType', d.doc_type,
              'version', d.version, 'file', json_build_object(
                'id', f.id, 'name', f.original_name, 'mime', f.mime,
                'sizeBytes', f.size_bytes, 'url', '/api/files/' || f.id
              ),
              'uploadedBy', json_build_object('id', u.id, 'name', u.name, 'email', u.email),
              'uploadedAt', d.uploaded_at, 'auditStatus', d.audit_status,
              'auditedBy', CASE WHEN a.id IS NOT NULL THEN
                json_build_object('id', a.id, 'name', a.name, 'email', a.email) END,
              'auditedAt', d.audited_at, 'auditNote', d.audit_note, 'locked', d.locked,
              'superseded', d.superseded_at IS NOT NULL
            ) END AS document
     FROM projects p
     LEFT JOIN documents d ON d.project_id = p.id AND ($2::text IS NULL OR d.doc_type = $2)
     LEFT JOIN files f ON f.id = d.file_id
     LEFT JOIN users u ON u.id = d.uploaded_by
     LEFT JOIN users a ON a.id = d.audited_by
     WHERE p.id = $1
     ORDER BY CASE WHEN $2::text IS NOT NULL THEN d.version END DESC,
              d.uploaded_at DESC, d.id DESC`,
    [projectId, docType ?? null],
  );
  const [project] = rows;
  if (!project) throw new AppError(404, "NOT_FOUND", "Project not found");
  return rows.flatMap(({ document }) => document ? [{
    ...document,
    file: canReadFile(user, { docType: document.docType, project }) ? document.file : null,
    uploadedAt: new Date(document.uploadedAt).toISOString(),
    auditedAt: document.auditedAt === null ? null : new Date(document.auditedAt).toISOString(),
  }] : []);
}
