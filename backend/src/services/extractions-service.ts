import { buffer } from "node:stream/consumers";
import { ZodError } from "zod";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { lineAmount } from "../lib/money.js";
import type { Storage } from "../storage/storage.js";
import { requireDocumentEditor } from "./documents-service.js";
import { createFilesService } from "./files-service.js";
import { postEntries } from "./ledger-service.js";
import type { PostEntryInput } from "./ledger-service.js";
import { recomputeStatus } from "./project-status.js";
import { parseTemplate, spreadsheetExtension } from "./template-parser.js";
import type { ExtractionKind, ExtractionRow } from "./template-parser.js";
import type { User } from "./users-service.js";

type UserRef = Pick<User, "id" | "name" | "email">;

interface StoredExtraction {
  id: number;
  projectId: number;
  documentId: number | null;
  kind: ExtractionKind;
  status: "draft" | "confirmed" | "discarded";
  data: { rows: ExtractionRow[] };
  warnings: string[];
  createdBy: UserRef;
  createdAt: string | Date;
  confirmedBy: UserRef | null;
  confirmedAt: string | Date | null;
}

const extractionSelect = `
  SELECT e.id, e.project_id AS "projectId", e.document_id AS "documentId", e.kind, e.status,
         e.data, e.warnings, e.created_at AS "createdAt", e.confirmed_at AS "confirmedAt",
         json_build_object('id', c.id, 'name', c.name, 'email', c.email) AS "createdBy",
         CASE WHEN t.id IS NOT NULL THEN json_build_object('id', t.id, 'name', t.name, 'email', t.email)
         END AS "confirmedBy"
  FROM extractions e JOIN users c ON c.id = e.created_by
  LEFT JOIN users t ON t.id = e.confirmed_by`;

function invalid(field: string, message: string) {
  return new ZodError([{ code: "custom", path: field.split("."), message }]);
}

function totalsFor(rows: ExtractionRow[]) {
  const sums = { funding: 0, expense: 0, returned: 0 };
  for (const row of rows) {
    sums[row.type] += row.amountCentavos;
    if (!Number.isSafeInteger(sums[row.type])) throw invalid("rows", "Total exceeds the safe centavo range");
  }
  return { fundingCentavos: sums.funding, expenseCentavos: sums.expense, returnedCentavos: sums.returned };
}

function toExtraction({ data, createdAt, confirmedAt, ...extraction }: StoredExtraction) {
  const rows = data.rows.map((row) => ({
    ...row,
    amountCentavos: lineAmount(row.quantity, row.unitPriceCentavos),
  }));
  return {
    ...extraction, rows, totals: totalsFor(rows),
    createdAt: new Date(createdAt).toISOString(),
    confirmedAt: confirmedAt === null ? null : new Date(confirmedAt).toISOString(),
  };
}

export async function getExtraction(db: Db, id: number, lock = false) {
  const { rows: [extraction] } = await db.query<StoredExtraction>(
    `${extractionSelect} WHERE e.id = $1 ${lock ? "FOR UPDATE OF e" : ""}`, [id],
  );
  if (!extraction) throw new AppError(404, "NOT_FOUND", "Extraction not found");
  return toExtraction(extraction);
}

export async function listProjectExtractions(db: Db, projectId: number) {
  // Older status-only records have no figures to review.
  const { rows } = await db.query<StoredExtraction>(
    `${extractionSelect} WHERE e.project_id = $1 AND jsonb_array_length(e.data->'rows') > 0 ORDER BY e.id DESC`,
    [projectId],
  );
  return rows.map(toExtraction);
}

function validateRows(kind: ExtractionKind, rows: ExtractionRow[]) {
  const returnedIndex = rows.findIndex((row) => row.type === "returned");
  if (kind === "budget" && returnedIndex !== -1) {
    throw invalid(`rows.${returnedIndex}.type`, "Returned rows are only allowed in liquidations");
  }
  totalsFor(rows);
}

export async function createExtraction(
  db: Db, actor: User, projectId: number, kind: ExtractionKind, rows: ExtractionRow[],
  documentId?: number, warnings: string[] = [],
) {
  return db.tx(async (tx) => {
    await requireDocumentEditor(tx, projectId, actor, true);
    if (documentId !== undefined) {
      const document = await tx.query(
        "SELECT id FROM documents WHERE id = $1 AND project_id = $2", [documentId, projectId],
      );
      if (!document.rows.length) throw invalid("documentId", "Document must belong to this project");
    }
    validateRows(kind, rows);
    const { rows: [{ id }] } = await tx.query<{ id: number }>(
      `INSERT INTO extractions (project_id, document_id, kind, data, warnings, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [projectId, documentId ?? null, kind, JSON.stringify({ rows }), JSON.stringify(warnings), actor.id],
    );
    return getExtraction(tx, id);
  });
}

export async function extractDocument(db: Db, storage: Storage, actor: User, documentId: number, kind: ExtractionKind) {
  const { rows: [document] } = await db.query<{ projectId: number; fileId: string; filename: string }>(
    `SELECT d.project_id AS "projectId", d.file_id AS "fileId", f.original_name AS filename
     FROM documents d JOIN files f ON f.id = d.file_id WHERE d.id = $1`, [documentId],
  );
  if (!document) throw new AppError(404, "NOT_FOUND", "Document not found");
  await requireDocumentEditor(db, document.projectId, actor);
  spreadsheetExtension(document.filename);

  const { stream } = await createFilesService(db, storage).openDownload(actor, document.fileId);
  const { rows, warnings } = await parseTemplate(await buffer(stream), document.filename, kind);
  return createExtraction(db, actor, document.projectId, kind, rows, documentId, warnings);
}

async function lockDraft(tx: Db, id: number) {
  const extraction = await getExtraction(tx, id, true);
  if (extraction.status !== "draft") throw new AppError(409, "CONFLICT", "Extraction is no longer a draft");
  return extraction;
}

export async function updateExtraction(db: Db, id: number, rows: ExtractionRow[]) {
  return db.tx(async (tx) => {
    const { kind } = await lockDraft(tx, id);
    validateRows(kind, rows);
    await tx.query("UPDATE extractions SET data = $2 WHERE id = $1", [id, JSON.stringify({ rows })]);
    return getExtraction(tx, id);
  });
}

export async function discardExtraction(db: Db, id: number) {
  return db.tx(async (tx) => {
    await lockDraft(tx, id);
    await tx.query("UPDATE extractions SET status = 'discarded' WHERE id = $1", [id]);
    return getExtraction(tx, id);
  });
}

function liquidationEntries(
  extraction: Awaited<ReturnType<typeof getExtraction>>, actor: User, occurredOn: string, title: string,
): PostEntryInput[] {
  const { id: extractionId, projectId, rows } = extraction;
  const funding = rows.filter(({ type }) => type === "funding");
  const largest = funding.reduce<ExtractionRow | undefined>(
    (best, row) => !best || row.amountCentavos > best.amountCentavos ? row : best, undefined,
  );
  const shared = { extractionId, projectId, occurredOn, createdById: actor.id, confirmedById: actor.id };
  const entries: PostEntryInput[] = [
    { ...shared, entryType: "addition", description: `Funds received · ${title}`, category: largest?.category ?? "other",
      lines: funding },
    { ...shared, entryType: "deduction", description: `Expenses · ${title}`, category: "project_expense",
      lines: rows.filter(({ type }) => type === "expense") },
    { ...shared, entryType: "addition", description: `Returned cash · ${title}`, category: "returned_cash",
      lines: rows.filter(({ type }) => type === "returned") },
  ];
  return entries.filter(({ lines }) => lines?.length);
}

export async function confirmExtraction(db: Db, id: number, actor: User, occurredOn: string) {
  return db.tx(async (tx) => {
    // Serialize competing confirmations for this project before locking its draft or posting to the ledger.
    const { rows: [project] } = await tx.query<{ title: string }>(
      `SELECT p.title FROM projects p JOIN extractions e ON e.project_id = p.id
       WHERE e.id = $1 FOR UPDATE OF p`, [id],
    );
    if (!project) throw new AppError(404, "NOT_FOUND", "Extraction not found");

    const extraction = await lockDraft(tx, id);
    const { projectId, kind } = extraction;
    let entries: Awaited<ReturnType<typeof postEntries>> = [];
    if (kind === "liquidation") {
      const confirmed = await tx.query(
        "SELECT id FROM extractions WHERE project_id = $1 AND kind = 'liquidation' AND status = 'confirmed'",
        [projectId],
      );
      if (confirmed.rows.length) throw new AppError(409, "CONFLICT", "This project already has a confirmed liquidation");
      entries = await postEntries(tx, liquidationEntries(extraction, actor, occurredOn, project.title));
      await tx.query(
        `UPDATE reserves SET status = 'released', released_at = now(), released_reason = 'liquidated'
         WHERE project_id = $1 AND status = 'active'`, [projectId],
      );
    }

    await tx.query(
      "UPDATE extractions SET status = 'confirmed', confirmed_by = $2, confirmed_at = now() WHERE id = $1",
      [id, actor.id],
    );
    await recomputeStatus(tx, projectId, actor);
    return { extraction: await getExtraction(tx, id), entries };
  });
}
