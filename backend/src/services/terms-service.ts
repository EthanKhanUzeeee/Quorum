import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";

interface Term {
  id: number;
  label: string;
  startsOn: string | null;
  endsOn: string | null;
  isCurrent: boolean;
}

type TermChanges = Partial<Omit<Term, "id">>;

const termColumns = `id, label, to_char(starts_on, 'YYYY-MM-DD') AS "startsOn",
  to_char(ends_on, 'YYYY-MM-DD') AS "endsOn", is_current AS "isCurrent"`;

export async function listTerms(db: Db): Promise<Term[]> {
  const { rows } = await db.query<Term>(
    `SELECT ${termColumns} FROM terms ORDER BY created_at DESC, id DESC`,
  );
  return rows;
}

export async function findCurrentTerm(db: Db): Promise<Term | null> {
  const { rows } = await db.query<Term>(
    `SELECT ${termColumns} FROM terms WHERE is_current`,
  );
  return rows[0] ?? null;
}

export async function createTerm(
  db: Db,
  input: TermChanges & { label: string },
): Promise<Term> {
  return writeTerm(db, input.isCurrent, async (tx) => {
    const { rows } = await tx.query<Term>(
      `INSERT INTO terms (label, starts_on, ends_on, is_current)
       VALUES ($1, $2, $3, $4) RETURNING ${termColumns}`,
      [
        input.label,
        input.startsOn ?? null,
        input.endsOn ?? null,
        input.isCurrent ?? false,
      ],
    );
    return rows[0];
  });
}

export async function updateTerm(
  db: Db,
  id: number,
  input: TermChanges,
): Promise<Term> {
  return writeTerm(db, input.isCurrent, async (tx) => {
    const { rows } = await tx.query<Term>(
      `UPDATE terms SET label = COALESCE($2, label),
          starts_on = CASE WHEN $3 THEN $4::date ELSE starts_on END,
          ends_on = CASE WHEN $5 THEN $6::date ELSE ends_on END,
          is_current = COALESCE($7, is_current)
       WHERE id = $1 RETURNING ${termColumns}`,
      [
        id,
        input.label ?? null,
        input.startsOn !== undefined,
        input.startsOn ?? null,
        input.endsOn !== undefined,
        input.endsOn ?? null,
        input.isCurrent ?? null,
      ],
    );
    if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Term not found");
    return rows[0];
  });
}

async function writeTerm(
  db: Db,
  makeCurrent: boolean | undefined,
  write: (tx: Db) => Promise<Term>,
): Promise<Term> {
  try {
    return await db.tx(async (tx) => {
      // Serialize switches even when no current row exists to lock.
      await tx.query("SELECT pg_advisory_xact_lock(2003, 2)");
      if (makeCurrent)
        await tx.query("UPDATE terms SET is_current = false WHERE is_current");
      return write(tx);
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "constraint" in error &&
      error.constraint === "terms_label_key"
    ) {
      throw new AppError(409, "CONFLICT", "Term label already exists");
    }
    throw error;
  }
}
