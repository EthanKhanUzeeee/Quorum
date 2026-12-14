import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "../src/db/index.js";
import { recomputeStatus } from "../src/services/project-status.js";
import { createTestApp } from "./helpers/index.js";

let db: Database;
let app: Awaited<ReturnType<typeof createTestApp>>["app"];
let officer: ReturnType<typeof request.agent>;
let head: ReturnType<typeof request.agent>;
let reader: ReturnType<typeof request.agent>;
let treasurer: ReturnType<typeof request.agent>;
const projects = "/api/projects";

beforeAll(async () => {
  ({ db, app } = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "projects-test-session-secret" },
  }));
  await db.query(
    `INSERT INTO users (id, email, name, roles) VALUES
       (1, 'officer@xu.edu.ph', 'Officer', ARRAY['officer']),
       (2, 'head@xu.edu.ph', 'Project Head', ARRAY['member']),
       (3, 'reader@xu.edu.ph', 'Reader', ARRAY['member']),
       (4, 'treasurer@xu.edu.ph', 'Treasurer', ARRAY['treasurer'])`,
  );
  await db.query("INSERT INTO terms (id, label) VALUES (1, 'Other term'), (3, 'List term')");
  async function login(name: string) {
    const agent = request.agent(app).set("X-OrgTrack", "1");
    await agent.post("/api/auth/dev-login").send({ email: `${name}@xu.edu.ph` }).expect(200);
    return agent;
  }
  [officer, head, reader, treasurer] = await Promise.all([
    login("officer"), login("head"), login("reader"), login("treasurer"),
  ]);
});

afterAll(async () => {
  await db?.close();
});

test("creates draft projects for officers, defaults to the current term, and validates references", async () => {
  await request(app).get(projects).expect(401);
  await head.post(projects).send({ title: "Member project" }).expect(403);
  const missing = await officer.post(projects).send({ title: "No term" }).expect(400);
  expect(missing.body.error).toMatchObject({ code: "VALIDATION", fields: { termId: expect.any(String) } });
  await db.query("INSERT INTO terms (id, label, is_current) VALUES (2, 'Current term', true)");

  const created = await officer.post(projects).send({ title: "Default term" }).expect(201);
  const progress = { preDocs: 0, preDocsTotal: 3, postDocs: 0, postDocsTotal: 3, signaturesPre: 0, signaturesPost: 0 };
  expect(created.body).toEqual({
    id: expect.any(Number), title: "Default term", status: "draft",
    term: { id: 2, label: "Current term", startsOn: null, endsOn: null, isCurrent: true },
    venue: "", startsOn: null, endsOn: null, head: null, coHead: null, progress,
    description: "", executionNotes: "", budgetGapNotes: "",
    createdBy: { id: 1, name: "Officer", email: "officer@xu.edu.ph" },
    createdAt: expect.any(String), updatedAt: expect.any(String),
    documents: {
      pre: { project_proposal: null, budget_proposal: null, student_agreement: null },
      post: { liquidation_report: null, documentation_report: null, evaluation: null },
    },
    signatures: [], reserve: null, ledgerEntryIds: [], extractions: [],
    checklist: { pre: expect.any(Array), post: expect.any(Array) },
    canEdit: true, canAudit: false,
  });
  const explicit = await officer.post(projects).send({ title: "Other term", termId: 1 }).expect(201);
  expect(explicit.body.term.id).toBe(1);
  const badRef = await officer.post(projects).send({ title: "Unknown term", termId: 999 }).expect(400);
  expect(badRef.body.error.fields.termId).toEqual(expect.any(String));
});

test("restricts edits to project editors and logs changed fields with the editor name snapshot", async () => {
  const created = await officer.post(projects).send({
    title: "Narrative", termId: 1, headId: 2, startsOn: "2027-02-03",
  }).expect(201);
  const other = await officer.post(projects).send({ title: "Other", termId: 1 }).expect(201);
  const path = `${projects}/${created.body.id}`;
  await head.patch(`${projects}/${other.body.id}`).send({ title: "Denied" }).expect(403);
  await reader.patch(path).send({ title: "Denied" }).expect(403);
  await head.patch(`${path}/heads`).send({ headId: null, coHeadId: 2 }).expect(403);

  const saved = await head.patch(path).send({
    title: "Narrative", executionNotes: "New plan", startsOn: null,
  }).expect(200);
  expect(saved.body).toMatchObject({ executionNotes: "New plan", startsOn: null, canEdit: true });
  const noOp = await head.patch(path).send({ executionNotes: "New plan", startsOn: null }).expect(200);
  expect(noOp.body.updatedAt).toBe(saved.body.updatedAt);

  const assigned = await officer.patch(`${path}/heads`).send({ headId: null, coHeadId: 2 }).expect(200);
  expect(assigned.body).toMatchObject({ head: null, coHead: { id: 2 } });
  const coHeadDetail = await head.get(path).expect(200);
  expect(coHeadDetail.body.canEdit).toBe(true);
  await db.query("UPDATE users SET name = 'Renamed head' WHERE id = 2");

  const first = await reader.get(`${path}/edit-logs`).query({ pageSize: 1 }).expect(200);
  expect(first.body).toMatchObject({
    page: 1, pageSize: 1, total: 2,
    items: [{ editorName: "Officer", changes: { headId: { from: 2, to: null }, coHeadId: { from: null, to: 2 } } }],
  });
  const second = await reader.get(`${path}/edit-logs`).query({ page: 2, pageSize: 1 }).expect(200);
  expect(second.body.items[0]).toMatchObject({
    editorName: "Project Head",
    changes: { executionNotes: { from: "", to: "New plan" }, startsOn: { from: "2027-02-03", to: null } },
  });
  expect(second.body.items[0].changes).not.toHaveProperty("title");

  await db.query("UPDATE projects SET status = 'cancelled' WHERE id = $1", [created.body.id]);
  await head.patch(path).send({ venue: "Cancelled" }).expect(409);
  await reader.get(`${projects}/99999/edit-logs`).expect(404);
});

test("filters and pages project cards in date order, treating search wildcards as literals", async () => {
  const drafts = [
    { title: "100%_Ready!", startsOn: "2027-04-09", headId: 2 },
    { title: "Venue match", venue: "100%_ready!", startsOn: "2027-04-09", coHeadId: 2 },
    { title: "Description match", description: "100%_READY!", headId: 2 },
    { title: "100abReady!", headId: 2 },
    { title: "100%_Ready! no head" },
  ];
  const ids: number[] = [];
  for (const draft of drafts) {
    const response = await officer.post(projects).send({ termId: 3, ...draft }).expect(201);
    ids.push(response.body.id);
  }
  await officer.post(projects).send({ title: "100%_Ready!", termId: 1, headId: 2 }).expect(201);
  await db.query("UPDATE projects SET status = 'approved' WHERE id = $1", [ids[1]]);

  const filters = { termId: 3, q: "100%_ready!", headId: 2, status: "draft,approved", pageSize: 2 };
  const first = await reader.get(projects).query(filters).expect(200);
  expect(first.body).toMatchObject({ items: [{ id: ids[1] }, { id: ids[0] }], total: 3, page: 1, pageSize: 2 });
  expect(first.body.items[0]).not.toHaveProperty("description");
  const second = await reader.get(projects).query({ ...filters, page: 2 }).expect(200);
  expect(second.body).toMatchObject({ items: [{ id: ids[2] }], total: 3, page: 2 });
  const pastEnd = await reader.get(projects).query({ ...filters, page: 3 }).expect(200);
  expect(pastEnd.body).toEqual({ items: [], total: 3, page: 3, pageSize: 2 });

  const approved = await reader.get(projects).query({ ...filters, status: "approved" }).expect(200);
  expect(approved.body).toMatchObject({ items: [{ id: ids[1] }], total: 1 });
  await reader.get(projects).query({ status: "draft,unknown" }).expect(400);
  await reader.get(projects).query({ pageSize: 101 }).expect(400);
});

test("returns latest documents and related details while protecting the Student Agreement file", async () => {
  const created = await officer.post(projects).send({ title: "Project detail", termId: 1, coHeadId: 2 }).expect(201);
  const id = created.body.id;
  const path = `${projects}/${id}`;
  const pdf = "00000000-0000-4000-8000-000000000001";
  const agreement = "00000000-0000-4000-8000-000000000002";
  await db.query(
    `INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by) VALUES
       ($1, 'file-a', 'report.pdf', 'application/pdf', 100, 1),
       ($2, 'file-b', 'agreement.pdf', 'application/pdf', 200, 1)`,
    [pdf, agreement],
  );
  await db.query(
    `INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status, superseded_at)
     VALUES ($1, 'pre', 'student_agreement', 1, $2, 1, 'not_required', now()),
            ($1, 'pre', 'student_agreement', 2, $2, 1, 'not_required', null),
            ($1, 'post', 'liquidation_report', 1, $3, 1, 'audited', null)`,
    [id, agreement, pdf],
  );
  await db.query(
    `INSERT INTO signatures (project_id, package, signatory, signed_on, logged_by)
     VALUES ($1, 'pre', 'president', '2027-01-03', 1), ($1, 'post', 'moderator', '2027-01-04', 1)`,
    [id],
  );
  await db.query(
    `INSERT INTO reserves (project_id, amount_centavos, status, released_at, released_reason)
     VALUES ($1, 2500, 'released', now(), 'liquidated')`,
    [id],
  );
  await db.query(
    `INSERT INTO extractions (project_id, kind, status, data, created_by)
     VALUES ($1, 'liquidation', 'confirmed', '{"rows":[]}', 4)`,
    [id],
  );
  const { rows: [entry] } = await db.query<{ id: number }>(
    `INSERT INTO ledger_entries (
       project_id, entry_type, amount_centavos, category, description, occurred_on,
       balance_before, balance_after, created_by, confirmed_by
     ) VALUES ($1, 'deduction', 100, 'project_expense', 'Report', '2027-01-03', 0, -100, 4, 4)
     RETURNING id`,
    [id],
  );

  const progress = { preDocs: 1, preDocsTotal: 3, postDocs: 1, postDocsTotal: 3, signaturesPre: 1, signaturesPost: 1 };
  const visible = await head.get(path).expect(200);
  expect(visible.body).toMatchObject({
    progress, reserve: { amountCentavos: 2500, status: "released", releasedReason: "liquidated" },
    signatures: [{ package: "pre", signedOn: "2027-01-03", photo: null }, { package: "post" }],
    documents: { pre: { student_agreement: { version: 2, file: { id: agreement } } } },
    ledgerEntryIds: [entry.id], extractions: [], canEdit: true, canAudit: false,
  });
  expect(visible.body.checklist.post).toContainEqual(
    expect.objectContaining({ key: "ledger:liquidation", done: true }),
  );
  const redacted = await reader.get(path).expect(200);
  expect(redacted.body).toMatchObject({
    documents: {
      pre: { student_agreement: { version: 2, file: null, superseded: false } },
      post: { liquidation_report: { file: { id: pdf } } },
    },
    canEdit: false, canAudit: false,
  });
  const auditor = await treasurer.get(path).expect(200);
  expect(auditor.body).toMatchObject({ canAudit: true, canEdit: true });

  const list = await reader.get(projects).query({ q: "Project detail" }).expect(200);
  expect(list.body.items).toMatchObject([{ id, progress }]);
});

test("recomputes after a document and records an explicit start only once from approved", async () => {
  const created = await officer.post(projects).send({ title: "Post-event", termId: 1, headId: 2 }).expect(201);
  const id = created.body.id;
  const path = `${projects}/${id}`;
  await head.post(`${path}/start-post-event`).expect(409);
  await db.query(
    `WITH file AS (
       INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by)
       VALUES ('00000000-0000-4000-8000-000000000003', 'proposal', 'proposal.pdf', 'application/pdf', 100, 1)
       RETURNING id
     )
     INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status)
     SELECT $1, 'pre', 'project_proposal', 1, id, 1, 'not_required' FROM file`,
    [id],
  );
  const editor = { id: 1, name: "Officer" };
  expect(await recomputeStatus(db, id, editor)).toBe("pre_event");
  expect(await recomputeStatus(db, id, editor)).toBe("pre_event");

  await db.query("UPDATE projects SET status = 'approved' WHERE id = $1", [id]);
  await reader.post(`${path}/start-post-event`).expect(403);
  const result = await head.post(`${path}/start-post-event`).expect(200);
  expect(result.body.status).toBe("post_event");
  await head.post(`${path}/start-post-event`).expect(409);
  const logs = await head.get(`${path}/edit-logs`).expect(200);
  expect(logs.body.items).toMatchObject([
    { note: "STATUS · approved → post_event", changes: { status: { from: "approved", to: "post_event" } } },
    { note: "STATUS · draft → pre_event", changes: { status: { from: "draft", to: "pre_event" } } },
  ]);
});
