import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import {
  createLedgerEntry,
  getLedgerEntry,
  getLedgerSummary,
  ledgerCategories,
  ledgerEntryTypes,
  listLedgerEntries,
  reverseLedgerEntry,
} from "../services/ledger-service.js";

const positiveId = z.number().int().min(1).max(2147483647);
const queryInteger = z.string().regex(/^\d+$/).transform(Number);
const queryId = queryInteger.pipe(positiveId);
const entryId = z.object({ id: queryId });
const date = z.string().date();
const centavos = z.number().int().nonnegative();
const requiredText = z.string().refine((value) => value.trim().length > 0, "Required");
const receiptFileId = z.guid().optional();

const filters = z.object({
  q: z.string().optional(),
  type: z.enum(ledgerEntryTypes).optional(),
  category: z.enum(ledgerCategories).optional(),
  projectId: queryId.optional(),
  termId: queryId.optional(),
  from: date.optional(),
  to: date.optional(),
  page: queryId.optional().transform((value) => value ?? 1),
  pageSize: queryInteger.pipe(z.number().int().min(1).max(100)).optional()
    .transform((value) => value ?? 25),
});

const manualEntry = z.object({
  entryType: z.enum(ledgerEntryTypes),
  category: z.enum(ledgerCategories).exclude(["reversal"]),
  description: requiredText,
  occurredOn: date,
  projectId: positiveId.optional(),
  receiptFileId,
  amountCentavos: centavos.optional(),
  lines: z.array(z.object({
    particular: requiredText,
    quantity: z.union([z.string(), z.number()]),
    unitPriceCentavos: centavos,
    receiptFileId,
  })).optional(),
});

const reversal = z.object({ reason: requiredText });

export async function getSummary(db: Db, _req: Request, res: Response) {
  res.json(await getLedgerSummary(db));
}

export async function getEntries(db: Db, req: Request, res: Response) {
  res.json(await listLedgerEntries(db, filters.parse(req.query)));
}

export async function getEntry(db: Db, req: Request, res: Response) {
  const { id } = entryId.parse(req.params);
  res.json(await getLedgerEntry(db, id));
}

export async function postEntry(db: Db, req: Request, res: Response) {
  res.status(201).json(await createLedgerEntry(db, req.user!.id, manualEntry.parse(req.body)));
}

export async function postReversal(db: Db, req: Request, res: Response) {
  const { id } = entryId.parse(req.params);
  const { reason } = reversal.parse(req.body);
  res.status(201).json(await reverseLedgerEntry(db, req.user!.id, id, reason));
}
