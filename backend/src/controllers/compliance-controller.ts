import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { getCompliance } from "../services/compliance-service.js";

const query = z.object({
  termId: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(2147483647)).optional(),
});

export async function getComplianceBoard(db: Db, req: Request, res: Response) {
  const { termId } = query.parse(req.query);
  res.json(await getCompliance(db, termId));
}
