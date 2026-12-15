import { Readable } from "node:stream";
import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "../src/db/index.js";
import { createTestApp } from "./helpers/index.js";

let db: Database;
let treasurer: ReturnType<typeof request.agent>;
let officer: ReturnType<typeof request.agent>;
let head: ReturnType<typeof request.agent>;
let member: ReturnType<typeof request.agent>;
const signedOn = "2026-12-12";
const pdf = Buffer.from("%PDF-1.7");
const signatories = ["president", "moderator", "osa_coordinator"];

beforeAll(async () => {
  const setup = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "audit-test-fixture" },
    storage: {
      async put() {},
      async get() { return Readable.from([pdf]); },
      async exists() { return true; },
    },
  });
  db = setup.db;
  await db.query("INSERT INTO terms (id, label, is_current) VALUES (1, 'Current', true)");
  await db.query(`INSERT INTO users (id, email, name, roles) VALUES
    (1, 'treasurer@xu.edu.ph', 'Treasurer', ARRAY['treasurer']),
    (2, 'officer@xu.edu.ph', 'Officer', ARRAY['officer']),
    (3, 'head@xu.edu.ph', 'Head', ARRAY['member']),
    (4, 'member@xu.edu.ph', 'Member', ARRAY['member'])`);
  [treasurer, officer, head, member] = await Promise.all(
    ["treasurer", "officer", "head", "member"].map(async (name) => {
      const agent = request.agent(setup.app).set("X-OrgTrack", "1");
      await agent.post("/api/auth/dev-login").send({ email: `${name}@xu.edu.ph` }).expect(200);
      return agent;
    }),
  );
});

afterAll(async () => {
  await db?.close();
});

async function createProject(title: string) {
  const { body } = await officer.post("/api/projects").send({ title, headId: 3 }).expect(201);
  expect(body.extractions).toEqual([]);
  return `/api/projects/${body.id}`;
}

async function upload(project: string, docType: string) {
  const { body } = await head.post(`${project}/documents`).field("docType", docType)
    .attach("file", pdf, "document.pdf").expect(201);
  return `/api/documents/${body.id}/audit`;
}

test("runs the project lifecycle through liquidation and releases the ledger hold", async () => {
  const project = await createProject("Workshop");
  await upload(project, "project_proposal");
  const budget = await upload(project, "budget_proposal");
  await upload(project, "student_agreement");
  expect((await member.get(project).expect(200)).body.status).toBe("pre_event");
  const decision = { decision: "audited", reserveCentavos: 6000, note: "Reviewed" };
  await member.post(budget).send(decision).expect(403);
  await head.post(budget).send(decision).expect(403);
  await officer.post(budget).send(decision).expect(403);
  const { body: audited } = await treasurer.post(budget).send(decision).expect(200);
  expect(audited).toMatchObject({ auditStatus: "audited", locked: true, auditedBy: { id: 1 }, auditNote: "Reviewed" });
  expect(audited.auditedAt).toEqual(expect.any(String));
  await treasurer.post(budget).send({ decision: "rejected", note: "Too late" }).expect(409);
  const { body: held } = await member.get("/api/ledger/summary").expect(200);
  expect(held.reservedCentavos).toBe(6000);
  expect(held.availableCentavos).toBe(held.balanceCentavos - 6000);

  for (const signatory of signatories) {
    await head.put(`${project}/signatures/pre/${signatory}`).send({ signedOn }).expect(200);
  }
  const { body: approved } = await member.get(project).expect(200);
  expect(approved.status).toBe("approved");
  expect(Object.values(approved.documents.pre)).toEqual(
    Array.from({ length: 3 }, () => expect.objectContaining({ locked: true })),
  );

  const liquidation = await upload(project, "liquidation_report");
  expect((await member.get(project).expect(200)).body.status).toBe("post_event");
  await upload(project, "documentation_report");
  await upload(project, "evaluation");
  await treasurer.post(liquidation).send({ decision: "audited" }).expect(200);
  const { body: draft } = await head.post(`${project}/extractions`).send({
    kind: "liquidation",
    rows: [{ type: "expense", particular: "Supplies", category: "fees", quantity: "1", unitPriceCentavos: 5000 }],
  }).expect(201);
  const { body: patched } = await head.patch(project).send({ venue: "Hall" }).expect(200);
  expect(patched.extractions).toEqual([draft]);
  for (const signatory of signatories) {
    await head.put(`${project}/signatures/post/${signatory}`).send({ signedOn }).expect(200);
  }
  expect((await member.get(project).expect(200)).body.status).toBe("post_event");
  const { body: confirmed } = await treasurer.post(`/api/extractions/${draft.id}/confirm`)
    .send({ occurredOn: signedOn }).expect(200);
  const { body: cleared } = await member.get(project).expect(200);
  expect(cleared).toMatchObject({
    status: "cleared", reserve: { status: "released", releasedReason: "liquidated" },
    extractions: [confirmed.extraction], ledgerEntryIds: [confirmed.entries[0].id],
  });
  expect(cleared.documents.post).toMatchObject({
    liquidation_report: { locked: true },
    documentation_report: { locked: false },
    evaluation: { locked: false },
  });
  expect((await member.get("/api/ledger/summary").expect(200)).body.reservedCentavos).toBe(0);
  await treasurer.post(budget).send(decision).expect(409);
  await officer.post(`${project}/cancel`).send({ reason: "Withdrawn" }).expect(409);
  await head.delete(`${project}/signatures/post/moderator`).expect(409);
});

test("validates audits, replaces an active hold, and releases it on officer cancellation", async () => {
  const project = await createProject("Cancelled workshop");
  const proposal = await upload(project, "project_proposal");
  const oldBudget = await upload(project, "budget_proposal");
  const budget = await upload(project, "budget_proposal");
  await treasurer.post(proposal).send({ decision: "audited" }).expect(400);
  await treasurer.post(oldBudget).send({ decision: "audited", reserveCentavos: 1 }).expect(409);
  await treasurer.post(budget).send({ decision: "audited" }).expect(400);
  await treasurer.post(budget).send({ decision: "audited", reserveCentavos: -1 }).expect(400);
  const { body: rejected } = await treasurer.post(budget).send({ decision: "rejected", note: "Revise" }).expect(200);
  expect(rejected).toMatchObject({ auditStatus: "rejected", auditNote: "Revise", locked: false });
  expect((await member.get(project).expect(200)).body.reserve).toBeNull();
  await treasurer.post(budget).send({ decision: "audited", reserveCentavos: 0 }).expect(200);
  expect((await member.get(project).expect(200)).body.reserve).toMatchObject({ amountCentavos: 0, status: "active" });
  const correction = await upload(project, "budget_proposal");
  await treasurer.post(correction).send({ decision: "audited", reserveCentavos: 1200 }).expect(200);
  expect((await member.get("/api/ledger/summary").expect(200)).body.reservedCentavos).toBe(1200);
  await head.post(`${project}/cancel`).send({ reason: "Venue unavailable" }).expect(403);
  const { body: cancelled } = await officer.post(`${project}/cancel`).send({ reason: "Venue unavailable" }).expect(200);
  expect(cancelled).toMatchObject({
    status: "cancelled", reserve: { amountCentavos: 1200, status: "released", releasedReason: "cancelled" },
  });
  expect((await member.get("/api/ledger/summary").expect(200)).body.reservedCentavos).toBe(0);
  const { body: logs } = await member.get(`${project}/edit-logs`).expect(200);
  expect(logs.items[0]).toMatchObject({
    note: "CANCEL · Venue unavailable", changes: { status: { from: "pre_event", to: "cancelled" } },
  });
});

test("lets the treasurer reject a pending document that the signatures already locked", async () => {
  const project = await createProject("Signed first");
  await upload(project, "project_proposal");
  const budget = await upload(project, "budget_proposal");
  await upload(project, "student_agreement");
  for (const signatory of signatories) {
    await head.put(`${project}/signatures/pre/${signatory}`).send({ signedOn }).expect(200);
  }
  const { body } = await treasurer.post(budget).send({ decision: "rejected", note: "Wrong total" }).expect(200);
  expect(body).toMatchObject({ auditStatus: "rejected", locked: true });
});
