import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { requireDocumentEditor } from "../services/documents-service.js";
import { deleteSignature, putSignature } from "../services/signatures-service.js";
import type { Storage } from "../storage/storage.js";

const params = z.object({
  id: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(2147483647)),
  package: z.enum(["pre", "post"]),
  signatory: z.enum(["president", "moderator", "osa_coordinator"]),
});
const body = z.object({ signedOn: z.string().date(), photoFileId: z.guid().optional() });

export async function authorizeSignatureLog(db: Db, req: Request) {
  const { id } = params.parse(req.params);
  await requireDocumentEditor(db, id, req.user!);
}

export async function putProjectSignature(db: Db, storage: Storage, req: Request, res: Response) {
  res.json(await putSignature(db, storage, params.parse(req.params), req.user!, body.parse(req.body), req.file));
}

export async function deleteProjectSignature(db: Db, req: Request, res: Response) {
  await deleteSignature(db, params.parse(req.params), req.user!);
  res.status(204).end();
}
