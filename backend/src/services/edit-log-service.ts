import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import type { User } from "./users-service.js";

export type EditLogEditor = Pick<User, "id" | "name">;
export type EditChanges = Record<string, { from: unknown; to: unknown }>;

interface EditLogRow {
  id: number;
  editorName: string;
  note: string;
  changes: EditChanges;
  createdAt: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
}

export async function writeEditLog(
  q: Db,
  projectId: number,
  editor: EditLogEditor,
  note: string,
  changes: EditChanges = {},
): Promise<void> {
  await q.query(
    `INSERT INTO edit_logs (project_id, editor_id, editor_name, note, changes)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [projectId, editor.id, editor.name, note, JSON.stringify(changes)],
  );
}

export async function listEditLogs(q: Db, projectId: number, { page, pageSize }: Pagination) {
  const { rows: [result] } = await q.query<{ total: number; items: EditLogRow[] }>(
    `WITH page_rows AS (
       SELECT id, editor_name AS "editorName", note, changes, created_at AS "createdAt"
       FROM edit_logs WHERE project_id = $1
       ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3
     )
     SELECT (SELECT count(*)::int FROM edit_logs WHERE project_id = $1) AS total,
            COALESCE((SELECT json_agg(page_rows ORDER BY "createdAt" DESC, id DESC)
                      FROM page_rows), '[]'::json) AS items
     FROM projects WHERE id = $1`,
    [projectId, pageSize, (page - 1) * pageSize],
  );
  if (!result) throw new AppError(404, "NOT_FOUND", "Project not found");
  return {
    items: result.items.map((row) => ({ ...row, createdAt: new Date(row.createdAt).toISOString() })),
    page,
    pageSize,
    total: result.total,
  };
}
