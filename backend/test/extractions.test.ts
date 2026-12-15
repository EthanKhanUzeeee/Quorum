import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "../src/db/index.js";
import { createTestApp } from "./helpers/index.js";

let db: Database;
let app: Awaited<ReturnType<typeof createTestApp>>["app"];
let treasurer: ReturnType<typeof request.agent>;
let head: ReturnType<typeof request.agent>;
let member: ReturnType<typeof request.agent>;
const date = { occurredOn: "2026-08-03" };

const expense = { type: "expense", particular: "Supplies", category: "fees", quantity: "2.50", unitPriceCentavos: 2000 };
const smallFunding = { type: "funding", particular: "Table sales", category: "fundraising", quantity: "1", unitPriceCentavos: 200 };
const largeFunding = { ...smallFunding, particular: "Workshop grant", category: "grant", unitPriceCentavos: 10000 };
const returned = { type: "returned", particular: "Change", category: "returned_cash", quantity: "1", unitPriceCentavos: 500 };
const extractionUrl = (id: number) => `/api/extractions/${id}`;
const fixture = (filename: string) => fileURLToPath(new URL(`./fixtures/${filename}`, import.meta.url));

beforeAll(async () => {
  const files = new Map<string, Buffer>();
  ({ db, app } = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "extraction-tests" },
    storage: {
      async put(key, bytes) { files.set(key, bytes); },
      async get(key) { return Readable.from([files.get(key)!]); },
      async exists(key) { return files.has(key); },
    },
  }));
  await db.query(`INSERT INTO users (id, email, name, roles) VALUES
    (1, 'treasurer@xu.edu.ph', 'Treasurer', ARRAY['treasurer']),
    (2, 'head@xu.edu.ph', 'Project Head', ARRAY['member']),
    (3, 'member@xu.edu.ph', 'Member', ARRAY['member'])`);
  await db.query("INSERT INTO terms (id, label) VALUES (1, 'Fall')");
  await db.query(`INSERT INTO projects (id, term_id, title, created_by, head_id, status) VALUES
    (1, 1, 'Workshop', 1, 2, 'draft'), (2, 1, 'Rollback project', 1, 2, 'draft'),
    (3, 1, 'Other project', 1, 2, 'draft')`);
  await db.query("INSERT INTO reserves (project_id, amount_centavos) VALUES (1, 7500), (2, 500)");
  const agents = await Promise.all(["treasurer", "head", "member"].map(async (name) => {
    const agent = request.agent(app).set("X-OrgTrack", "1");
    await agent.post("/api/auth/dev-login").send({ email: `${name}@xu.edu.ph` }).expect(200);
    return agent;
  }));
  [treasurer, head, member] = agents;
});

afterAll(async () => {
  await db?.close();
});

test("serves both template downloads to active roster users", async () => {
  await request(app).get("/api/templates/budget.xlsx").expect(401);
  for (const kind of ["budget", "liquidation"]) {
    await member.get(`/api/templates/${kind}.xlsx`).expect(200)
      .expect("Content-Disposition", new RegExp(`^attachment; filename="?${kind}\\.xlsx"?$`))
      .expect("Content-Type", /spreadsheetml/);
  }
});

test("creates spreadsheet drafts, validates the source document and rejects a renamed PDF", async () => {
  const { body: workbook } = await head.post("/api/projects/1/documents")
    .field("docType", "budget_proposal").attach("file", fixture("liquidation.xlsx")).expect(201);
  await member.post(`/api/documents/${workbook.id}/extractions`).send({ kind: "budget" }).expect(403);
  const { body: budget } = await head.post(`/api/documents/${workbook.id}/extractions`).send({ kind: "budget" }).expect(201);
  expect(budget).toMatchObject({
    projectId: 1, documentId: workbook.id, kind: "budget", status: "draft",
    totals: { fundingCentavos: 50000, expenseCentavos: 10100, returnedCentavos: 0 },
    warnings: ["Row 4: returned rows are only allowed in liquidations"],
  });
  await head.post("/api/projects/2/extractions").send({ kind: "budget", documentId: workbook.id, rows: [expense] })
    .expect(400);

  const { body: csv } = await head.post("/api/projects/1/documents")
    .field("docType", "budget_proposal").attach("file", fixture("liquidation.csv")).expect(201);
  const { body: parsed } = await head.post(`/api/documents/${csv.id}/extractions`)
    .send({ kind: "liquidation" }).expect(201);
  expect(parsed.rows).toHaveLength(3);
  expect((await member.get("/api/projects/1").expect(200)).body.extractions.map(({ id }: { id: number }) => id))
    .toEqual([parsed.id, budget.id]);

  const { body: pdf } = await head.post("/api/projects/1/documents")
    .field("docType", "budget_proposal").attach("file", fixture("renamed-pdf.csv")).expect(201);
  const { body } = await head.post(`/api/documents/${pdf.id}/extractions`).send({ kind: "budget" }).expect(415);
  expect(body.error.code).toBe("UNSUPPORTED_TYPE");
});

test("enforces draft permissions, recomputes amounts, and confirms a budget without posting", async () => {
  const input = { kind: "budget", rows: [{ ...expense, amountCentavos: 1 }] };
  await member.post("/api/projects/1/extractions").send(input).expect(403);
  await head.post("/api/projects/1/extractions").send({ kind: "budget", rows: [returned] }).expect(400);
  const { body: draft } = await head.post("/api/projects/1/extractions").send(input).expect(201);
  const url = extractionUrl(draft.id);
  const { body: read } = await member.get(url).expect(200);
  expect(read.rows[0].amountCentavos).toBe(5000);
  expect(read.totals.expenseCentavos).toBe(5000);
  await head.patch(url).send({ rows: [expense] }).expect(403);
  await head.post(`${url}/discard`).expect(403);
  await head.post(`${url}/confirm`).send(date).expect(403);

  const { body: updated } = await treasurer.patch(url).send({ rows: [{ ...expense, quantity: "1.20" }] }).expect(200);
  expect(updated.totals.expenseCentavos).toBe(2400);
  const { body: before } = await member.get("/api/ledger/summary").expect(200);
  const { body: confirmed } = await treasurer.post(`${url}/confirm`).send(date).expect(200);
  expect(confirmed).toMatchObject({ extraction: { status: "confirmed", confirmedBy: { id: 1 } }, entries: [] });
  expect((await member.get("/api/ledger/summary").expect(200)).body).toEqual(before);
  await treasurer.patch(url).send({ rows: [expense] }).expect(409);
  await treasurer.post(`${url}/discard`).expect(409);

  const { body: another } = await head.post("/api/projects/1/extractions").send(input).expect(201);
  const discardedUrl = extractionUrl(another.id);
  const { body: discarded } = await treasurer.post(`${discardedUrl}/discard`).expect(200);
  expect(discarded.status).toBe("discarded");
  await treasurer.post(`${discardedUrl}/confirm`).send(date).expect(409);
});

test("rejects reversal categories on manual creation and draft editing", async () => {
  const reversal = { ...smallFunding, category: "reversal" };
  const path = "/api/projects/1/extractions";
  const { body: rejectedCreate } = await head.post(path)
    .send({ kind: "liquidation", rows: [reversal] }).expect(400);
  expect(rejectedCreate.error).toMatchObject({
    code: "VALIDATION", fields: { "rows.0.category": expect.any(String) },
  });

  const { body: draft } = await head.post(path).send({ kind: "liquidation", rows: [smallFunding] }).expect(201);
  const url = extractionUrl(draft.id);
  const { body: rejectedEdit } = await treasurer.patch(url).send({ rows: [reversal] }).expect(400);
  expect(rejectedEdit.error).toMatchObject({
    code: "VALIDATION", fields: { "rows.0.category": expect.any(String) },
  });
  expect((await treasurer.get(url).expect(200)).body.rows).toEqual(draft.rows);
});

test("posts liquidation groups in order, releases the reserve, and allows only one confirmation", async () => {
  const input = { kind: "liquidation", rows: [smallFunding, largeFunding, expense, returned] };
  const { body: first } = await head.post("/api/projects/1/extractions").send(input).expect(201);
  const { body: second } = await head.post("/api/projects/1/extractions").send(input).expect(201);
  const responses = await Promise.all([first.id, second.id].map((id) =>
    treasurer.post(`${extractionUrl(id)}/confirm`).send(date),
  ));
  expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
  const { extraction, entries } = responses.find(({ status }) => status === 200)!.body;
  expect(extraction).toMatchObject({ status: "confirmed", confirmedBy: { id: 1 } });
  expect(entries).toMatchObject([
    { entryType: "addition", category: "grant", description: "Funds received · Workshop",
      amountCentavos: 10200, balanceBeforeCentavos: 0, balanceAfterCentavos: 10200, lineCount: 2, project: { id: 1 } },
    { entryType: "deduction", category: "project_expense", description: "Expenses · Workshop",
      amountCentavos: 5000, balanceBeforeCentavos: 10200, balanceAfterCentavos: 5200, lineCount: 1, project: { id: 1 } },
    { entryType: "addition", category: "returned_cash", description: "Returned cash · Workshop",
      amountCentavos: 500, balanceBeforeCentavos: 5200, balanceAfterCentavos: 5700, lineCount: 1, project: { id: 1 } },
  ]);
  for (const entry of entries) {
    const { body } = await member.get(`/api/ledger/entries/${entry.id}`).expect(200);
    expect(body.extractionId).toBe(extraction.id);
    expect(body.lines).toHaveLength(entry.lineCount);
  }
  const { body: project } = await member.get("/api/projects/1").expect(200);
  expect(project.reserve).toMatchObject({ status: "released", releasedReason: "liquidated" });
  expect(project.reserve.releasedAt).toEqual(expect.any(String));
  await treasurer.post(`${extractionUrl(extraction.id)}/confirm`).send(date).expect(409);
});

test("rolls back an earlier ledger insert when a later group's balance overflows", async () => {
  const { body: before } = await member.get("/api/ledger/summary").expect(200);
  const { body: draft } = await head.post("/api/projects/2/extractions").send({
    kind: "liquidation", rows: [smallFunding, { ...returned, unitPriceCentavos: Number.MAX_SAFE_INTEGER }],
  }).expect(201);
  const url = extractionUrl(draft.id);
  const { body } = await treasurer.post(`${url}/confirm`).send(date).expect(400);
  expect(body.error.fields.amountCentavos).toBe("Resulting balance is out of range");
  expect((await member.get("/api/ledger/summary").expect(200)).body).toEqual(before);
  const { body: entries } = await member.get("/api/ledger/entries?projectId=2").expect(200);
  expect(entries.items).toEqual([]);
  expect((await member.get(url).expect(200)).body.status).toBe("draft");
  expect((await member.get("/api/projects/2").expect(200)).body.reserve.status).toBe("active");
});

test("recomputes the project's status after its final clearance requirement is met", async () => {
  await db.query("UPDATE projects SET status = 'post_event' WHERE id = 3");
  await db.query(`INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by)
    VALUES ('10000000-0000-0000-0000-000000000003', 'report', 'report.pdf', 'application/pdf', 20, 1)`);
  await db.query(`INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status)
    SELECT 3, 'post', doc_type, 1, '10000000-0000-0000-0000-000000000003', 1, audit_status
    FROM (VALUES ('liquidation_report', 'audited'), ('documentation_report', 'not_required'),
      ('evaluation', 'not_required')) AS docs(doc_type, audit_status)`);
  await db.query(`INSERT INTO signatures (project_id, package, signatory, signed_on, logged_by)
    SELECT 3, 'post', signatory, '2026-08-03', 1
    FROM unnest(ARRAY['president', 'moderator', 'osa_coordinator']) AS signatory`);

  const { body: draft } = await head.post("/api/projects/3/extractions")
    .send({ kind: "liquidation", rows: [expense] }).expect(201);
  const { body: confirmed } = await treasurer.post(`${extractionUrl(draft.id)}/confirm`).send(date).expect(200);
  expect(confirmed.entries).toHaveLength(1);
  expect((await member.get("/api/projects/3").expect(200)).body.status).toBe("cleared");
});
