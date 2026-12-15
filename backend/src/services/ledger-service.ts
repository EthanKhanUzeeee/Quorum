import { ZodError } from "zod";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { lineAmount, pesosToCentavos } from "../lib/money.js";
import type { FileRef } from "./files-service.js";
import type { User } from "./users-service.js";

export const ledgerEntryTypes = ["addition", "deduction"] as const;
export const ledgerCategories = [
  "opening_balance", "dues", "fundraising", "grant", "participant_counterpart", "sponsorship",
  "returned_cash", "project_expense", "equipment", "fees", "reversal", "other",
] as const;

type LedgerEntryType = typeof ledgerEntryTypes[number];
type LedgerCategory = typeof ledgerCategories[number];
type UserRef = Pick<User, "id" | "name" | "email">;

interface EntryInput {
  entryType: LedgerEntryType;
  category: LedgerCategory;
  description: string;
  occurredOn: string;
  projectId?: number | null;
  receiptFileId?: string | null;
  amountCentavos?: number;
  lines?: readonly LineInput[];
}

interface LineInput {
  particular: string;
  quantity: string | number;
  unitPriceCentavos: number;
  receiptFileId?: string | null;
}

export interface PostEntryInput extends EntryInput {
  createdById: number;
  confirmedById: number;
  extractionId?: number | null;
  reversesEntryId?: number | null;
}

interface EntryRow {
  id: number;
  entryType: LedgerEntryType;
  amountCentavos: string;
  category: LedgerCategory;
  description: string;
  occurredOn: string;
  project: { id: number; title: string } | null;
  lineCount: number;
  hasReceipt: boolean;
  balanceBeforeCentavos: string;
  balanceAfterCentavos: string;
  reversesEntryId: number | null;
  reversedByEntryId: number | null;
  confirmedBy: UserRef;
  confirmedAt: Date | string;
}

interface DetailRow extends EntryRow {
  createdBy: UserRef;
  extractionId: number | null;
  receipt: FileRef | null;
}

interface LineRow {
  position: number;
  particular: string;
  quantity: string;
  unitPriceCentavos: string;
  amountCentavos: string;
  receipt: FileRef | null;
}

interface LedgerFilters {
  q?: string;
  type?: LedgerEntryType;
  category?: LedgerCategory;
  projectId?: number;
  termId?: number;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

const lineStats = `
  SELECT entry_id, count(*)::int AS line_count, bool_or(receipt_file_id IS NOT NULL) AS has_receipt
  FROM ledger_lines WHERE entry_id IN (SELECT id FROM selected) GROUP BY entry_id`;

const entryColumns = `
  e.id, e.entry_type AS "entryType", e.amount_centavos::text AS "amountCentavos",
  e.category, e.description, to_char(e.occurred_on, 'YYYY-MM-DD') AS "occurredOn",
  CASE WHEN p.id IS NOT NULL THEN json_build_object('id', p.id, 'title', p.title) END AS project,
  coalesce(stats.line_count, 0) AS "lineCount",
  (e.receipt_file_id IS NOT NULL OR coalesce(stats.has_receipt, false)) AS "hasReceipt",
  e.balance_before::text AS "balanceBeforeCentavos", e.balance_after::text AS "balanceAfterCentavos",
  e.reverses_entry_id AS "reversesEntryId", reversal.id AS "reversedByEntryId",
  json_build_object('id', confirmer.id, 'name', confirmer.name, 'email', confirmer.email) AS "confirmedBy",
  e.confirmed_at AS "confirmedAt"`;

const entryJoins = `
  FROM selected e
  JOIN users confirmer ON confirmer.id = e.confirmed_by
  LEFT JOIN projects p ON p.id = e.project_id
  LEFT JOIN stats ON stats.entry_id = e.id
  LEFT JOIN ledger_entries reversal ON reversal.reverses_entry_id = e.id`;

const receiptColumn = `CASE WHEN f.id IS NOT NULL THEN json_build_object(
  'id', f.id, 'name', f.original_name, 'mime', f.mime, 'sizeBytes', f.size_bytes,
  'url', '/api/files/' || f.id::text) END AS receipt`;

function readCentavos(value: string): number {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) throw new RangeError("Ledger amount exceeds the safe integer range");
  return amount;
}

function toEntry<T extends EntryRow>(row: T) {
  return {
    ...row,
    amountCentavos: readCentavos(row.amountCentavos),
    balanceBeforeCentavos: readCentavos(row.balanceBeforeCentavos),
    balanceAfterCentavos: readCentavos(row.balanceAfterCentavos),
    confirmedAt: new Date(row.confirmedAt).toISOString(),
  };
}

export async function getLedgerSummary(db: Db) {
  const { rows: [summary] } = await db.query<{
    balanceCentavos: string;
    reservedCentavos: string;
    availableCentavos: string;
    entryCount: number;
    lastEntryAt: Date | string | null;
  }>(
    `WITH held AS (
       SELECT coalesce(sum(amount_centavos), 0) AS total FROM reserves WHERE status = 'active'
     )
     SELECT balance_centavos::text AS "balanceCentavos", held.total::text AS "reservedCentavos",
            (balance_centavos - held.total)::text AS "availableCentavos",
            (SELECT count(*)::int FROM ledger_entries) AS "entryCount",
            (SELECT confirmed_at FROM ledger_entries ORDER BY id DESC LIMIT 1) AS "lastEntryAt"
     FROM ledger_state CROSS JOIN held WHERE id = 1`,
  );
  return {
    balanceCentavos: readCentavos(summary.balanceCentavos),
    reservedCentavos: readCentavos(summary.reservedCentavos),
    availableCentavos: readCentavos(summary.availableCentavos),
    entryCount: summary.entryCount,
    lastEntryAt: summary.lastEntryAt === null ? null : new Date(summary.lastEntryAt).toISOString(),
  };
}

export async function listLedgerEntries(db: Db, filters: LedgerFilters) {
  const { q, type, category, projectId, termId, from, to, page, pageSize } = filters;
  const pattern = q ? `%${q.replace(/[!%_]/g, "!$&")}%` : null;
  const { rows: [result] } = await db.query<{ total: number; items: EntryRow[] }>(
    `WITH matching AS (
       SELECT e.* FROM ledger_entries e
       LEFT JOIN projects p ON p.id = e.project_id
       LEFT JOIN terms t ON t.id = $5
       WHERE ($1::text IS NULL OR e.description ILIKE $1 ESCAPE '!' OR p.title ILIKE $1 ESCAPE '!'
         OR e.id IN (SELECT entry_id FROM ledger_lines WHERE particular ILIKE $1 ESCAPE '!'))
         AND ($2::text IS NULL OR e.entry_type = $2)
         AND ($3::text IS NULL OR e.category = $3)
         AND ($4::int IS NULL OR e.project_id = $4)
         AND ($5::int IS NULL OR p.term_id = $5 OR (e.project_id IS NULL
           AND e.occurred_on BETWEEN t.starts_on AND t.ends_on))
         AND ($6::date IS NULL OR e.occurred_on >= $6)
         AND ($7::date IS NULL OR e.occurred_on <= $7)
     ), selected AS (
       SELECT * FROM matching ORDER BY id DESC LIMIT $8 OFFSET $9
     ), stats AS (${lineStats}), entries AS (SELECT ${entryColumns} ${entryJoins})
     SELECT (SELECT count(*)::int FROM matching) AS total,
            coalesce(json_agg(entries ORDER BY id DESC), '[]'::json) AS items FROM entries`,
    [pattern, type ?? null, category ?? null, projectId ?? null, termId ?? null,
      from ?? null, to ?? null, pageSize, (page - 1) * pageSize],
  );
  return { items: result.items.map(toEntry), page, pageSize, total: result.total };
}

export async function getLedgerEntry(db: Db, id: number) {
  const { rows: [entry] } = await db.query<DetailRow>(
    `WITH selected AS (SELECT * FROM ledger_entries WHERE id = $1), stats AS (${lineStats})
     SELECT ${entryColumns}, ${receiptColumn}, e.extraction_id AS "extractionId",
            json_build_object('id', creator.id, 'name', creator.name, 'email', creator.email) AS "createdBy"
     ${entryJoins}
     JOIN users creator ON creator.id = e.created_by
     LEFT JOIN files f ON f.id = e.receipt_file_id`,
    [id],
  );
  if (!entry) throw new AppError(404, "NOT_FOUND", "Ledger entry not found");
  const { rows: lines } = await db.query<LineRow>(
    `SELECT l.position, l.particular, l.quantity::text, l.unit_price_centavos::text AS "unitPriceCentavos",
            l.amount_centavos::text AS "amountCentavos", ${receiptColumn}
     FROM ledger_lines l LEFT JOIN files f ON f.id = l.receipt_file_id
     WHERE l.entry_id = $1 ORDER BY l.position`,
    [id],
  );
  return {
    ...toEntry(entry),
    lines: lines.map((line) => ({
      ...line, unitPriceCentavos: readCentavos(line.unitPriceCentavos), amountCentavos: readCentavos(line.amountCentavos),
    })),
  };
}

function invalid(path: (string | number)[], message: string) {
  return new ZodError([{ code: "custom", path, message }]);
}

function prepareEntry(input: PostEntryInput) {
  const lines = (input.lines ?? []).map((line, index) => {
    let scaledQuantity: number;
    try {
      scaledQuantity = pesosToCentavos(line.quantity);
    } catch {
      throw invalid(["lines", index, "quantity"], "Expected a positive quantity with up to two decimal places");
    }
    if (scaledQuantity <= 0 || scaledQuantity > 9_999_999_999) {
      throw invalid(["lines", index, "quantity"], "Quantity must be between 0.01 and 99999999.99");
    }
    let amountCentavos: number;
    try {
      amountCentavos = lineAmount(line.quantity, line.unitPriceCentavos);
    } catch {
      throw invalid(["lines", index, "unitPriceCentavos"], "Unit price or line amount is out of range");
    }
    return { ...line, quantity: String(line.quantity).trim(), position: index + 1, amountCentavos };
  });
  const total = lines.reduce((sum, line) => sum + BigInt(line.amountCentavos), 0n);
  const amountCentavos = lines.length ? Number(total) : input.amountCentavos;
  if (amountCentavos === undefined || !Number.isSafeInteger(amountCentavos) || amountCentavos <= 0) {
    throw invalid(["amountCentavos"], "Entry amount must be a positive safe integer in centavos");
  }
  if (lines.length && input.amountCentavos !== undefined && input.amountCentavos !== amountCentavos) {
    throw invalid(["amountCentavos"], "Amount must equal the sum of line amounts");
  }
  return { ...input, amountCentavos, lines };
}

async function validateReferences(q: Db, inputs: readonly PostEntryInput[]) {
  const projectIds = [...new Set(inputs.flatMap((input) => input.projectId == null ? [] : [input.projectId]))];
  if (projectIds.length) {
    // Acquire project locks before the balance lock, in the same order as liquidation posting.
    const { rows } = await q.query<{ id: number }>(
      "SELECT id FROM projects WHERE id = ANY($1::int[]) ORDER BY id FOR KEY SHARE", [projectIds],
    );
    if (rows.length !== projectIds.length) throw invalid(["projectId"], "Project does not exist");
  }

  const receipts = inputs.flatMap((input) => {
    const references = (input.lines ?? []).flatMap((line, index) => line.receiptFileId
      ? [{ id: line.receiptFileId.toLowerCase(), path: ["lines", index, "receiptFileId"] }]
      : []);
    if (input.receiptFileId) references.unshift({ id: input.receiptFileId.toLowerCase(), path: ["receiptFileId"] });
    return references;
  });
  if (receipts.length) {
    const ids = [...new Set(receipts.map(({ id }) => id))];
    const { rows } = await q.query<{ id: string }>(
      "SELECT id FROM files WHERE id = ANY($1::uuid[]) FOR KEY SHARE", [ids],
    );
    const found = new Set(rows.map(({ id }) => id));
    const missing = receipts.find(({ id }) => !found.has(id));
    if (missing) throw invalid(missing.path, "Receipt file does not exist");
  }
}

/** Append in input order using the caller's transaction, including any related writes. */
export async function postEntries(q: Db, inputs: readonly PostEntryInput[]) {
  if (!inputs.length) return [];
  const entries = inputs.map(prepareEntry);
  // LOCK TABLE requires an explicit transaction. The row lock below serializes postings.
  await q.query("LOCK TABLE ledger_state IN ROW SHARE MODE");
  return q.tx((tx) => appendEntries(tx, entries));
}

async function appendEntries(q: Db, entries: readonly ReturnType<typeof prepareEntry>[]) {
  await validateReferences(q, entries);
  const { rows: [state] } = await q.query<{ balance: string }>(
    "SELECT balance_centavos::text AS balance FROM ledger_state WHERE id = 1 FOR UPDATE",
  );
  let balance = BigInt(state.balance);
  const ids: number[] = [];

  for (const entry of entries) {
    if (entry.reversesEntryId != null) {
      const { rows } = await q.query("SELECT id FROM ledger_entries WHERE reverses_entry_id = $1", [entry.reversesEntryId]);
      if (rows.length) throw new AppError(409, "CONFLICT", "Ledger entry is already reversed");
    }
    const amount = BigInt(entry.amountCentavos);
    const after = entry.entryType === "addition" ? balance + amount : balance - amount;
    if (!Number.isSafeInteger(Number(after))) throw invalid(["amountCentavos"], "Resulting balance is out of range");
    const { rows: [{ id }] } = await q.query<{ id: number }>(
      `INSERT INTO ledger_entries (
         entry_type, amount_centavos, category, description, occurred_on, project_id, extraction_id,
         reverses_entry_id, receipt_file_id, balance_before, balance_after, created_by, confirmed_by, confirmed_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, clock_timestamp()) RETURNING id`,
      [entry.entryType, entry.amountCentavos, entry.category, entry.description, entry.occurredOn,
        entry.projectId ?? null, entry.extractionId ?? null, entry.reversesEntryId ?? null, entry.receiptFileId ?? null,
        balance.toString(), after.toString(), entry.createdById, entry.confirmedById],
    );
    if (entry.lines.length) {
      await q.query(
        `INSERT INTO ledger_lines (entry_id, position, particular, quantity, unit_price_centavos, amount_centavos, receipt_file_id)
         SELECT $1, position, particular, quantity, "unitPriceCentavos", "amountCentavos", "receiptFileId"
         FROM jsonb_to_recordset($2::jsonb) AS line(position int, particular text, quantity numeric,
           "unitPriceCentavos" bigint, "amountCentavos" bigint, "receiptFileId" uuid)`,
        [id, JSON.stringify(entry.lines)],
      );
    }
    ids.push(id);
    balance = after;
  }

  await q.query("UPDATE ledger_state SET balance_centavos = $1 WHERE id = 1", [balance.toString()]);
  const { rows } = await q.query<EntryRow>(
    `WITH selected AS (SELECT * FROM ledger_entries WHERE id = ANY($1::int[])), stats AS (${lineStats})
     SELECT ${entryColumns} ${entryJoins} ORDER BY e.id`,
    [ids],
  );
  return rows.map(toEntry);
}

export async function createLedgerEntry(db: Db, actorId: number, input: EntryInput & {
  category: Exclude<LedgerCategory, "reversal">;
}) {
  return db.tx(async (q) => {
    const [entry] = await postEntries(q, [{ ...input, createdById: actorId, confirmedById: actorId }]);
    return entry;
  });
}

export async function reverseLedgerEntry(db: Db, actorId: number, id: number, reason: string) {
  return db.tx(async (q) => {
    const { rows: [source] } = await q.query<{
      type: LedgerEntryType; amount: string; category: LedgerCategory; projectId: number | null;
    }>(
      `SELECT entry_type AS type, amount_centavos::text AS amount, category, project_id AS "projectId"
       FROM ledger_entries WHERE id = $1`,
      [id],
    );
    if (!source) throw new AppError(404, "NOT_FOUND", "Ledger entry not found");
    if (source.category === "reversal") throw new AppError(409, "CONFLICT", "A reversal cannot be reversed");
    const [entry] = await postEntries(q, [{
      entryType: source.type === "addition" ? "deduction" : "addition",
      category: "reversal",
      amountCentavos: readCentavos(source.amount),
      description: `Reversal of #${id} · ${reason}`,
      // The organization is in the Philippines; a UTC date is a day behind before 8 a.m.
      occurredOn: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" }),
      projectId: source.projectId,
      reversesEntryId: id,
      createdById: actorId,
      confirmedById: actorId,
    }]);
    return entry;
  });
}
