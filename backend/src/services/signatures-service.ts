import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import type { Storage } from "../storage/storage.js";
import { requireDocumentEditor } from "./documents-service.js";
import { writeEditLog } from "./edit-log-service.js";
import { createFilesService } from "./files-service.js";
import type { FileRef } from "./files-service.js";
import { latestProjectDocuments, recomputeStatus } from "./project-status.js";
import type { Stage, Signatory } from "./project-status.js";
import type { User } from "./users-service.js";

interface SignatureSlot {
  id: number;
  package: Stage;
  signatory: Signatory;
}

interface SignatureInput {
  signedOn: string;
  photoFileId?: string;
}

interface SignatureRow {
  package: Stage;
  signatory: Signatory;
  signedOn: string;
  photo: FileRef | null;
  loggedAt: Date | string;
}

export async function putSignature(
  db: Db,
  storage: Storage,
  slot: SignatureSlot,
  actor: User,
  input: SignatureInput,
  upload?: Express.Multer.File,
) {
  const { id, package: stage, signatory } = slot;
  return db.tx(async (tx) => {
    await requireDocumentEditor(tx, id, actor, true);
    const { signedOn, photoFileId } = input;
    if (upload && photoFileId) {
      throw new AppError(400, "VALIDATION", "Provide either photo or photoFileId");
    }
    if (photoFileId) {
      const { rows: [file] } = await tx.query<{ restricted: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM documents WHERE file_id = f.id AND doc_type = 'student_agreement'
         ) AS restricted FROM files f WHERE f.id = $1`,
        [photoFileId],
      );
      if (!file) throw new AppError(400, "VALIDATION", "Photo file does not exist");
      if (file.restricted) throw new AppError(403, "FORBIDDEN", "Student Agreement files cannot be shared as signature photos");
    }
    const photoId = upload ? (await createFilesService(tx, storage).saveUpload(actor, upload)).id : photoFileId;
    const { rows: [signature] } = await tx.query<SignatureRow>(
      `WITH saved AS (
         INSERT INTO signatures (project_id, package, signatory, signed_on, photo_file_id, logged_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (project_id, package, signatory) DO UPDATE
           SET signed_on = EXCLUDED.signed_on, photo_file_id = EXCLUDED.photo_file_id,
               logged_by = EXCLUDED.logged_by, logged_at = now()
         RETURNING *
       )
       SELECT s.package, s.signatory, to_char(s.signed_on, 'YYYY-MM-DD') AS "signedOn",
              s.logged_at AS "loggedAt", CASE WHEN f.id IS NOT NULL THEN
                json_build_object('id', f.id, 'name', f.original_name, 'mime', f.mime,
                                  'sizeBytes', f.size_bytes, 'url', '/api/files/' || f.id)
              END AS photo
       FROM saved s LEFT JOIN files f ON f.id = s.photo_file_id`,
      [id, stage, signatory, signedOn, photoId ?? null, actor.id],
    );
    await tx.query(
      `UPDATE documents SET locked = true WHERE id IN (
         SELECT d.id FROM (${latestProjectDocuments}) d
         WHERE d.stage = $2 AND ($2 = 'pre' OR d.doc_type = 'liquidation_report')
       ) AND (SELECT count(*) = 3 FROM signatures WHERE project_id = $1 AND package = $2)`,
      [id, stage],
    );
    await writeEditLog(tx, id, actor, `SIGN · ${stage} · ${signatory}`);
    await recomputeStatus(tx, id, actor);
    return {
      ...signature,
      loggedBy: { id: actor.id, name: actor.name, email: actor.email },
      loggedAt: new Date(signature.loggedAt).toISOString(),
    };
  });
}

export async function deleteSignature(db: Db, slot: SignatureSlot, actor: User) {
  const { id, package: stage, signatory } = slot;
  await db.tx(async (tx) => {
    const { status } = await requireDocumentEditor(tx, id, actor, true);
    if (status === "cleared") throw new AppError(409, "CONFLICT", "Cleared signatures cannot be undone");
    const { rows: [removed] } = await tx.query(
      "DELETE FROM signatures WHERE project_id = $1 AND package = $2 AND signatory = $3 RETURNING id",
      [id, stage, signatory],
    );
    if (removed) {
      await writeEditLog(tx, id, actor, `UNDO SIGN · ${stage} · ${signatory}`);
      await recomputeStatus(tx, id, actor);
    }
  });
}
