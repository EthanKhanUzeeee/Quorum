import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import {
  createTerm,
  findCurrentTerm,
  listTerms,
  updateTerm,
} from "../services/terms-service.js";

const termId = z.object({ id: z.coerce.number().int().min(1).max(2147483647) });
const termFields = z.object({
  label: z.string().min(1),
  startsOn: z.string().date().nullable().optional(),
  endsOn: z.string().date().nullable().optional(),
  isCurrent: z.boolean().optional(),
});

export async function getTerms(db: Db, res: Response) {
  res.json(await listTerms(db));
}

export async function getCurrentTerm(db: Db, res: Response) {
  res.json(await findCurrentTerm(db));
}

export async function postTerm(db: Db, req: Request, res: Response) {
  res.status(201).json(await createTerm(db, termFields.parse(req.body)));
}

export async function patchTerm(db: Db, req: Request, res: Response) {
  const { id } = termId.parse(req.params);
  res.json(await updateTerm(db, id, termFields.partial().parse(req.body)));
}
