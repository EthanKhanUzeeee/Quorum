import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { lineAmount } from "../lib/money.js";
import {
  confirmExtraction, createExtraction, discardExtraction, extractDocument, getExtraction,
  listProjectExtractions, updateExtraction,
} from "../services/extractions-service.js";
import { getProject } from "../services/projects-service.js";
import { extractionCategories, extractionKinds, normalizeQuantity, rowTypes } from "../services/template-parser.js";
import type { Storage } from "../storage/storage.js";

const positiveId = z.number().int().min(1).max(2147483647);
const params = z.object({ id: z.string().transform(Number).pipe(positiveId) });
const kind = z.enum(extractionKinds);
const draftRows = z.array(z.strictObject({
  type: z.enum(rowTypes),
  particular: z.string().trim().min(1),
  category: z.enum(extractionCategories),
  quantity: z.string(),
  unitPriceCentavos: z.number().int().nonnegative(),
  amountCentavos: z.number().int().nonnegative().optional(),
}).transform((row, ctx) => {
  let quantity: string;
  try {
    quantity = normalizeQuantity(row.quantity);
  } catch {
    ctx.addIssue({ code: "custom", path: ["quantity"], message: "Expected a positive quantity in range with up to two decimal places" });
    return z.NEVER;
  }
  try {
    return { ...row, quantity, amountCentavos: lineAmount(quantity, row.unitPriceCentavos) };
  } catch {
    ctx.addIssue({ code: "custom", path: ["unitPriceCentavos"], message: "Line amount exceeds the safe centavo range" });
    return z.NEVER;
  }
})).min(1);

const documentDraft = z.strictObject({ kind });
const manualDraft = z.strictObject({ kind, documentId: positiveId.optional(), rows: draftRows });
const changes = z.strictObject({ rows: draftRows });
const confirmation = z.strictObject({ occurredOn: z.iso.date() });
const empty = z.strictObject({}).optional();

export async function postDocumentExtraction(db: Db, storage: Storage, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  const input = documentDraft.parse(req.body);
  res.status(201).json(await extractDocument(db, storage, req.user!, id, input.kind));
}

export async function postProjectExtraction(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  const input = manualDraft.parse(req.body);
  res.status(201).json(await createExtraction(db, req.user!, id, input.kind, input.rows, input.documentId));
}

export async function getProjectWithExtractions(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  const project = await getProject(db, id, req.user!);
  res.json({ ...project, extractions: await listProjectExtractions(db, id) });
}

export async function getExtractionDetail(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  res.json(await getExtraction(db, id));
}

export async function patchExtraction(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  const { rows } = changes.parse(req.body);
  res.json(await updateExtraction(db, id, rows));
}

export async function postDiscardExtraction(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  empty.parse(req.body);
  res.json(await discardExtraction(db, id));
}

export async function postConfirmExtraction(db: Db, req: Request, res: Response) {
  const { id } = params.parse(req.params);
  const { occurredOn } = confirmation.parse(req.body);
  res.json(await confirmExtraction(db, id, req.user!, occurredOn));
}
