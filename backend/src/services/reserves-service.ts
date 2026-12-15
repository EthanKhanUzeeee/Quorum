import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";

export async function holdReserve(tx: Db, projectId: number, documentId: number, amountCentavos: number) {
  const { rows: [held] } = await tx.query(
    `INSERT INTO reserves (project_id, source_document_id, amount_centavos)
     VALUES ($1, $2, $3)
     ON CONFLICT (project_id) DO UPDATE
       SET amount_centavos = EXCLUDED.amount_centavos, source_document_id = EXCLUDED.source_document_id
       WHERE reserves.status = 'active'
     RETURNING id`,
    [projectId, documentId, amountCentavos],
  );
  if (!held) throw new AppError(409, "CONFLICT", "A released reserve cannot be replaced");
}

export async function releaseCancelledReserve(tx: Db, projectId: number) {
  await tx.query(
    `UPDATE reserves SET status = 'released', released_at = now(), released_reason = 'cancelled'
     WHERE project_id = $1 AND status = 'active'`,
    [projectId],
  );
}
