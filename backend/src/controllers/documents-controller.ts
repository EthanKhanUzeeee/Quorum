import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { listDocumentHistory, requireDocumentEditor, uploadDocument } from "../services/documents-service.js";
import { postDocuments, preDocuments } from "../services/project-status.js";
import type { DocType } from "../services/project-status.js";
import type { Storage } from "../storage/storage.js";

const projectId = z.object({
  id: z.string().transform(Number).pipe(z.number().int().min(1).max(2147483647)),
});
const slot = z.strictObject({
  docType: z.custom<DocType>(
    (value) => typeof value === "string" &&
      (Object.hasOwn(preDocuments, value) || Object.hasOwn(postDocuments, value)),
    "Invalid document type",
  ),
});
const historyFilters = slot.partial();

export async function authorizeDocumentUpload(db: Db, req: Request) {
  const { id } = projectId.parse(req.params);
  await requireDocumentEditor(db, id, req.user!);
  if (!req.is("multipart/form-data")) {
    throw new AppError(400, "VALIDATION", "Expected multipart file and docType");
  }
}

export async function postDocument(db: Db, storage: Storage, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  const { docType } = slot.parse(req.body);
  res.status(201).json(await uploadDocument(db, storage, id, req.user!, docType, req.file));
}

export async function getDocumentHistory(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  const { docType } = historyFilters.parse(req.query);
  res.json(await listDocumentHistory(db, id, req.user!, docType));
}
