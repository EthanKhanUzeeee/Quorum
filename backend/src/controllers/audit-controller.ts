import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { auditDocument } from "../services/audit-service.js";

const params = z.object({ id: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(2147483647)) });
const body = z.object({
  decision: z.enum(["audited", "rejected"]),
  note: z.string().optional(),
  reserveCentavos: z.number().int().nonnegative().optional(),
});

export async function postAudit(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  res.json(await auditDocument(db, id, req.user!, body.parse(req.body)));
}
