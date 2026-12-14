import { randomUUID } from "node:crypto";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { canReadFile, isOfficerLevel } from "../lib/permissions.js";
import { validateUpload } from "../middlewares/upload.js";
import type { Storage } from "../storage/storage.js";
import type { User } from "./users-service.js";

export interface FileRef {
  id: string;
  name: string;
  mime: string;
  sizeBytes: number;
  url: string;
}

interface FileAccessRow {
  storageKey: string;
  originalName: string;
  mime: string;
  sizeBytes: number;
  docType: string | null;
  projectId: number | null;
  headId: number | null;
  coHeadId: number | null;
}

export type FilesService = ReturnType<typeof createFilesService>;

export function createFilesService(db: Db, storage: Storage) {
  return {
    async requireUploadPermission(user: User): Promise<void> {
      if (isOfficerLevel(user)) return;
      const { rows } = await db.query<{ allowed: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM projects WHERE head_id = $1 OR co_head_id = $1
         ) AS allowed`,
        [user.id],
      );
      if (!rows[0].allowed) throw new AppError(403, "FORBIDDEN", "You cannot upload files");
    },

    async saveUpload(user: Pick<User, "id">, file: Express.Multer.File | undefined): Promise<FileRef> {
      const { buffer, originalName, mime, extension } = validateUpload(file);
      const id = randomUUID();
      const month = new Date().toISOString().slice(0, 7).replace("-", "/");
      const storageKey = `${month}/${id}${extension}`;
      const sizeBytes = buffer.length;
      await db.tx(async (tx) => {
        await tx.query(
          `INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [id, storageKey, originalName, mime, sizeBytes, user.id],
        );
        await storage.put(storageKey, buffer, mime);
      });
      return { id, name: originalName, mime, sizeBytes, url: `/api/files/${id}` };
    },

    async openDownload(user: User, id: string) {
      const { rows } = await db.query<FileAccessRow>(
        `SELECT f.storage_key AS "storageKey", f.original_name AS "originalName", f.mime,
                f.size_bytes AS "sizeBytes", d.doc_type AS "docType", p.id AS "projectId",
                p.head_id AS "headId", p.co_head_id AS "coHeadId"
           FROM files f
           LEFT JOIN documents d ON d.file_id = f.id AND d.doc_type = 'student_agreement'
           LEFT JOIN projects p ON p.id = d.project_id
          WHERE f.id = $1`,
        [id],
      );
      const file = rows[0];
      if (!file) throw new AppError(404, "NOT_FOUND", "File not found");
      const allowed = rows.every((row) =>
        canReadFile(user, { docType: row.docType, project: row.projectId === null ? null : row }),
      );
      if (!allowed) throw new AppError(403, "FORBIDDEN", "You cannot view this file");

      const { storageKey, originalName, mime, sizeBytes } = file;
      return { originalName, mime, sizeBytes, stream: await storage.get(storageKey) };
    },
  };
}
