import { ZodError } from "zod";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { canEditProject, canReadFile, isTreasurer } from "../lib/permissions.js";
import { writeEditLog } from "./edit-log-service.js";
import type { EditChanges, Pagination } from "./edit-log-service.js";
import { listProjectExtractions } from "./extractions-service.js";
import type { FileRef } from "./files-service.js";
import { computeChecklist, confirmedLiquidation, latestProjectDocuments, recomputeStatus } from "./project-status.js";
import type { AuditStatus, DocType, ProjectFacts, ProjectStatus, Signatory, Stage } from "./project-status.js";
import { releaseCancelledReserve } from "./reserves-service.js";
import { findCurrentTerm } from "./terms-service.js";
import type { User } from "./users-service.js";

type UserRef = Pick<User, "id" | "name" | "email">;
type Term = NonNullable<Awaited<ReturnType<typeof findCurrentTerm>>>;
type DbTime = Date | string;

interface Narrative {
  title: string;
  description: string;
  venue: string;
  startsOn: string | null;
  endsOn: string | null;
  executionNotes: string;
  budgetGapNotes: string;
}

interface Heads {
  headId: number | null;
  coHeadId: number | null;
}

interface ProjectCard extends Pick<Narrative, "title" | "venue" | "startsOn" | "endsOn"> {
  id: number;
  term: Term;
  status: ProjectStatus;
  head: UserRef | null;
  coHead: UserRef | null;
  progress: {
    preDocs: number; preDocsTotal: 3; postDocs: number; postDocsTotal: 3;
    signaturesPre: number; signaturesPost: number;
  };
}

interface ProjectFilters extends Pagination {
  termId?: number;
  status?: ProjectStatus[];
  q?: string;
  headId?: number;
}

interface DocumentRow {
  id: number;
  projectId: number;
  stage: Stage;
  docType: DocType;
  version: number;
  file: FileRef | null;
  uploadedBy: UserRef;
  uploadedAt: DbTime;
  auditStatus: AuditStatus;
  auditedBy: UserRef | null;
  auditedAt: DbTime | null;
  auditNote: string;
  locked: boolean;
  superseded: boolean;
}

interface SignatureRow {
  package: Stage;
  signatory: Signatory;
  signedOn: string;
  photo: FileRef | null;
  loggedBy: UserRef;
  loggedAt: DbTime;
}

interface ReserveRow {
  amountCentavos: number;
  status: "active" | "released";
  createdAt: DbTime;
  releasedAt: DbTime | null;
  releasedReason: "liquidated" | "cancelled" | null;
}

interface DetailRow extends ProjectCard, Narrative {
  createdBy: UserRef;
  createdAt: DbTime;
  updatedAt: DbTime;
  documents: DocumentRow[];
  signatures: SignatureRow[];
  reserve: ReserveRow | null;
  hasConfirmedLiquidation: boolean;
  ledgerEntryIds: number[];
}

const narrativeColumns: Record<keyof Narrative, string> = {
  title: "title",
  description: "description",
  venue: "venue",
  startsOn: "starts_on",
  endsOn: "ends_on",
  executionNotes: "execution_notes",
  budgetGapNotes: "budget_gap_notes",
};
const headColumns: Record<keyof Heads, string> = { headId: "head_id", coHeadId: "co_head_id" };

const dateSql = (column: string) => `to_char(${column}, 'YYYY-MM-DD')`;
const userRefSql = (alias: string) => `CASE WHEN ${alias}.id IS NOT NULL THEN
  json_build_object('id', ${alias}.id, 'name', ${alias}.name, 'email', ${alias}.email) END`;
const fileRefSql = (alias: string) => `CASE WHEN ${alias}.id IS NOT NULL THEN
  json_build_object('id', ${alias}.id, 'name', ${alias}.original_name, 'mime', ${alias}.mime,
                    'sizeBytes', ${alias}.size_bytes, 'url', '/api/files/' || ${alias}.id) END`;

const cardColumns = `p.id, p.title, p.venue, p.status,
  ${dateSql("p.starts_on")} AS "startsOn", ${dateSql("p.ends_on")} AS "endsOn",
  json_build_object('id', t.id, 'label', t.label, 'isCurrent', t.is_current,
                    'startsOn', ${dateSql("t.starts_on")}, 'endsOn', ${dateSql("t.ends_on")}) AS term,
  ${userRefSql("h")} AS head, ${userRefSql("ch")} AS "coHead",
  json_build_object('preDocs', COALESCE(docs.pre, 0), 'preDocsTotal', 3,
                    'postDocs', COALESCE(docs.post, 0), 'postDocsTotal', 3,
                    'signaturesPre', COALESCE(sigs.pre, 0), 'signaturesPost', COALESCE(sigs.post, 0)) AS progress`;

const cardJoins = `
  JOIN terms t ON t.id = p.term_id
  LEFT JOIN users h ON h.id = p.head_id
  LEFT JOIN users ch ON ch.id = p.co_head_id
  CROSS JOIN LATERAL (
    SELECT count(*) FILTER (WHERE stage = 'pre') AS pre, count(*) FILTER (WHERE stage = 'post') AS post
    FROM (
      SELECT DISTINCT ON (doc_type) stage FROM documents
      WHERE project_id = p.id ORDER BY doc_type, version DESC
    ) latest
  ) docs
  CROSS JOIN LATERAL (
    SELECT count(*) FILTER (WHERE package = 'pre') AS pre, count(*) FILTER (WHERE package = 'post') AS post
    FROM signatures WHERE project_id = p.id
  ) sigs`;

export async function listProjects(db: Db, filters: ProjectFilters) {
  const { termId, status, q, headId, page, pageSize } = filters;
  const pattern = q === undefined ? null : `%${q.replace(/[!%_]/g, "!$&")}%`;
  const { rows: [result] } = await db.query<{ total: number; items: ProjectCard[] }>(
    `WITH matching AS (
       SELECT p.* FROM projects p
       WHERE ($1::int IS NULL OR p.term_id = $1)
         AND ($2::text[] IS NULL OR p.status = ANY($2))
         AND ($3::text IS NULL OR p.title ILIKE $3 ESCAPE '!'
                              OR p.venue ILIKE $3 ESCAPE '!'
                              OR p.description ILIKE $3 ESCAPE '!')
         AND ($4::int IS NULL OR $4 IN (p.head_id, p.co_head_id))
     ), page_projects AS (
       SELECT * FROM matching ORDER BY starts_on DESC NULLS LAST, id DESC LIMIT $5 OFFSET $6
     ), cards AS (
       SELECT ${cardColumns}, p.starts_on AS sort_date FROM page_projects p ${cardJoins}
     )
     SELECT (SELECT count(*)::int FROM matching) AS total,
            COALESCE(json_agg(to_jsonb(cards) - 'sort_date' ORDER BY sort_date DESC NULLS LAST, id DESC),
                     '[]'::json) AS items
     FROM cards`,
    [termId ?? null, status ?? null, pattern, headId ?? null, pageSize, (page - 1) * pageSize],
  );
  return { items: result.items, page, pageSize, total: result.total };
}

export async function listComplianceProjects(db: Db, termId: number) {
  const { rows } = await db.query<ProjectCard & ProjectFacts>(
    `WITH matching AS (
       SELECT * FROM projects WHERE term_id = $1 AND status <> 'cancelled'
     ), latest AS (
       SELECT DISTINCT ON (d.project_id, d.doc_type) d.project_id, d.stage, d.doc_type, d.audit_status
       FROM documents d JOIN matching p ON p.id = d.project_id
       ORDER BY d.project_id, d.doc_type, d.version DESC
     ), docs AS (
       SELECT project_id, count(*) FILTER (WHERE stage = 'pre') AS pre,
              count(*) FILTER (WHERE stage = 'post') AS post,
              json_agg(json_build_object('docType', doc_type, 'auditStatus', audit_status)
                       ORDER BY doc_type) AS facts
       FROM latest GROUP BY project_id
     ), sigs AS (
       SELECT s.project_id, count(*) FILTER (WHERE s.package = 'pre') AS pre,
              count(*) FILTER (WHERE s.package = 'post') AS post,
              json_agg(json_build_object('package', s.package, 'signatory', s.signatory)) AS facts
       FROM signatures s JOIN matching p ON p.id = s.project_id GROUP BY s.project_id
     ), liquidations AS (
       SELECT DISTINCT e.project_id FROM extractions e JOIN matching p ON p.id = e.project_id
       WHERE e.kind = 'liquidation' AND e.status = 'confirmed'
     )
     SELECT ${cardColumns},
            COALESCE(docs.facts, '[]'::json) AS documents,
            COALESCE(sigs.facts, '[]'::json) AS signatures,
            (r.project_id IS NOT NULL) AS "hasActiveReserve",
            (l.project_id IS NOT NULL) AS "hasConfirmedLiquidation"
     FROM matching p JOIN terms t ON t.id = p.term_id
     LEFT JOIN users h ON h.id = p.head_id LEFT JOIN users ch ON ch.id = p.co_head_id
     LEFT JOIN docs ON docs.project_id = p.id LEFT JOIN sigs ON sigs.project_id = p.id
     LEFT JOIN reserves r ON r.project_id = p.id AND r.status = 'active'
     LEFT JOIN liquidations l ON l.project_id = p.id
     ORDER BY p.starts_on DESC NULLS LAST, p.id DESC`,
    [termId],
  );
  return rows;
}

export async function getProject(db: Db, id: number, actor: User) {
  const { rows: [row] } = await db.query<DetailRow>(
    `SELECT ${cardColumns}, p.description, p.execution_notes AS "executionNotes",
            p.budget_gap_notes AS "budgetGapNotes", ${userRefSql("creator")} AS "createdBy",
            p.created_at AS "createdAt", p.updated_at AS "updatedAt",
            COALESCE((
              SELECT json_agg(json_build_object(
                'id', d.id, 'projectId', d.project_id, 'stage', d.stage, 'docType', d.doc_type,
                'version', d.version, 'file', ${fileRefSql("f")}, 'uploadedBy', ${userRefSql("u")},
                'uploadedAt', d.uploaded_at, 'auditStatus', d.audit_status, 'auditedBy', ${userRefSql("a")},
                'auditedAt', d.audited_at, 'auditNote', d.audit_note, 'locked', d.locked,
                'superseded', d.superseded_at IS NOT NULL
              ))
              FROM (${latestProjectDocuments}) d
              JOIN files f ON f.id = d.file_id
              JOIN users u ON u.id = d.uploaded_by
              LEFT JOIN users a ON a.id = d.audited_by
            ), '[]'::json) AS documents,
            COALESCE((
              SELECT json_agg(json_build_object(
                'package', s.package, 'signatory', s.signatory, 'signedOn', ${dateSql("s.signed_on")},
                'photo', ${fileRefSql("f")}, 'loggedBy', ${userRefSql("u")}, 'loggedAt', s.logged_at
              ) ORDER BY s.id)
              FROM signatures s JOIN users u ON u.id = s.logged_by
              LEFT JOIN files f ON f.id = s.photo_file_id WHERE s.project_id = p.id
            ), '[]'::json) AS signatures,
            (SELECT json_build_object(
              'amountCentavos', amount_centavos, 'status', status, 'createdAt', created_at,
              'releasedAt', released_at, 'releasedReason', released_reason
            ) FROM reserves WHERE project_id = p.id) AS reserve,
            ${confirmedLiquidation} AS "hasConfirmedLiquidation",
            ARRAY(SELECT id FROM ledger_entries WHERE project_id = p.id ORDER BY id DESC) AS "ledgerEntryIds"
     FROM projects p ${cardJoins} JOIN users creator ON creator.id = p.created_by
     WHERE p.id = $1`,
    [id],
  );
  if (!row) throw new AppError(404, "NOT_FOUND", "Project not found");

  const { documents, signatures, reserve, hasConfirmedLiquidation, createdAt, updatedAt, ...project } = row;
  const heads = { headId: row.head?.id ?? null, coHeadId: row.coHead?.id ?? null };
  const documentByType = new Map(documents.map((doc) => [doc.docType, {
    ...doc,
    file: canReadFile(actor, { docType: doc.docType, project: heads }) ? doc.file : null,
    uploadedAt: iso(doc.uploadedAt),
    auditedAt: doc.auditedAt === null ? null : iso(doc.auditedAt),
  }]));
  return {
    ...project,
    createdAt: iso(createdAt),
    updatedAt: iso(updatedAt),
    documents: {
      pre: {
        project_proposal: documentByType.get("project_proposal") ?? null,
        budget_proposal: documentByType.get("budget_proposal") ?? null,
        student_agreement: documentByType.get("student_agreement") ?? null,
      },
      post: {
        liquidation_report: documentByType.get("liquidation_report") ?? null,
        documentation_report: documentByType.get("documentation_report") ?? null,
        evaluation: documentByType.get("evaluation") ?? null,
      },
    },
    signatures: signatures.map((sig) => ({ ...sig, loggedAt: iso(sig.loggedAt) })),
    reserve: reserve && {
      ...reserve,
      createdAt: iso(reserve.createdAt),
      releasedAt: reserve.releasedAt === null ? null : iso(reserve.releasedAt),
    },
    checklist: computeChecklist({
      documents, signatures, hasActiveReserve: reserve?.status === "active", hasConfirmedLiquidation,
    }),
    extractions: await listProjectExtractions(db, id),
    canEdit: canEditProject(actor, heads),
    canAudit: isTreasurer(actor),
  };
}

function iso(value: DbTime): string {
  return new Date(value).toISOString();
}

type NewProject = Pick<Narrative, "title"> &
  Partial<Pick<Narrative, "description" | "venue" | "startsOn" | "endsOn"> & Heads> & { termId?: number };

export async function createProject(db: Db, editor: User, input: NewProject) {
  try {
    return await db.tx(async (tx) => {
      const termId = input.termId ?? (await findCurrentTerm(tx))?.id;
      if (termId === undefined) throw invalidReference("termId", "No current term is set");
      const { rows: [project] } = await tx.query<{ id: number }>(
        `INSERT INTO projects (title, term_id, description, venue, starts_on, ends_on, head_id, co_head_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [
          input.title, termId, input.description ?? "", input.venue ?? "", input.startsOn ?? null,
          input.endsOn ?? null, input.headId ?? null, input.coHeadId ?? null, editor.id,
        ],
      );
      return getProject(tx, project.id, editor);
    });
  } catch (error) {
    throw projectReferenceError(error);
  }
}

export async function updateProject(db: Db, id: number, editor: User, input: Partial<Narrative>) {
  return db.tx(async (tx) => {
    const project = await lockProject(tx, id);
    requireEditor(editor, project);
    if (project.status === "cancelled") {
      throw new AppError(409, "CONFLICT", "Cancelled projects cannot be edited");
    }
    await saveChanges<Narrative>(tx, id, editor, "NOTES", narrativeColumns, project, input);
    return getProject(tx, id, editor);
  });
}

export async function updateProjectHeads(db: Db, id: number, editor: User, input: Heads) {
  try {
    return await db.tx(async (tx) => {
      const project = await lockProject(tx, id);
      await saveChanges<Heads>(tx, id, editor, "HEADS", headColumns, project, input);
      return getProject(tx, id, editor);
    });
  } catch (error) {
    throw projectReferenceError(error);
  }
}

export async function startPostEvent(db: Db, id: number, editor: User) {
  return db.tx(async (tx) => {
    const project = await lockProject(tx, id);
    requireEditor(editor, project);
    if (project.status !== "approved") {
      throw new AppError(409, "CONFLICT", "Only an approved project can start post-event");
    }
    await recomputeStatus(tx, id, editor, { startPostEvent: true });
    return getProject(tx, id, editor);
  });
}

export async function cancelProject(db: Db, id: number, editor: User, reason: string) {
  return db.tx(async (tx) => {
    const { status } = await lockProject(tx, id);
    if (status === "cleared") throw new AppError(409, "CONFLICT", "Cleared projects cannot be cancelled");
    await releaseCancelledReserve(tx, id);
    if (status !== "cancelled") {
      await tx.query("UPDATE projects SET status = 'cancelled', updated_at = now() WHERE id = $1", [id]);
      await writeEditLog(tx, id, editor, `CANCEL · ${reason}`, { status: { from: status, to: "cancelled" } });
    }
    return getProject(tx, id, editor);
  });
}

async function lockProject(tx: Db, id: number) {
  const { rows: [project] } = await tx.query<Narrative & Heads & { status: ProjectStatus }>(
    `SELECT status, title, description, venue, ${dateSql("starts_on")} AS "startsOn",
            ${dateSql("ends_on")} AS "endsOn", execution_notes AS "executionNotes",
            budget_gap_notes AS "budgetGapNotes", head_id AS "headId", co_head_id AS "coHeadId"
     FROM projects WHERE id = $1 FOR UPDATE`,
    [id],
  );
  if (!project) throw new AppError(404, "NOT_FOUND", "Project not found");
  return project;
}

function requireEditor(user: User, project: Heads) {
  if (!canEditProject(user, project)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to edit this project");
  }
}

async function saveChanges<T extends Record<keyof T, string | number | null>>(
  tx: Db,
  id: number,
  editor: User,
  note: string,
  columns: Record<keyof T, string>,
  previous: T,
  input: Partial<T>,
) {
  const changes: EditChanges = {};
  const values: unknown[] = [id];
  const assignments: string[] = [];
  for (const field of Object.keys(columns) as (keyof T & string)[]) {
    const value = input[field];
    if (value === undefined || value === previous[field]) continue;
    changes[field] = { from: previous[field], to: value };
    values.push(value);
    assignments.push(`${columns[field]} = $${values.length}`);
  }
  if (assignments.length === 0) return;
  await tx.query(`UPDATE projects SET ${assignments.join(", ")}, updated_at = now() WHERE id = $1`, values);
  await writeEditLog(tx, id, editor, `${note} · ${Object.keys(changes).join(", ")}`, changes);
}

function invalidReference(field: string, message: string) {
  return new ZodError([{ code: "custom", path: [field], message }]);
}

function projectReferenceError(error: unknown): unknown {
  if (error && typeof error === "object" && "constraint" in error) {
    switch (error.constraint) {
      case "projects_term_id_fkey": return invalidReference("termId", "Term does not exist");
      case "projects_head_id_fkey": return invalidReference("headId", "Head does not exist");
      case "projects_co_head_id_fkey": return invalidReference("coHeadId", "Co-head does not exist");
    }
  }
  return error;
}
