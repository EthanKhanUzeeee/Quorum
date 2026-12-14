import { Readable } from "node:stream";
import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "../src/db/index.js";
import { createTestApp } from "./helpers/index.js";

const projects = "/api/projects";
const pdf = Buffer.from("%PDF-1.7\n");
let db: Database;
let officer: ReturnType<typeof request.agent>;
let head: ReturnType<typeof request.agent>;
let member: ReturnType<typeof request.agent>;

beforeAll(async () => {
  const files = new Map<string, Buffer>();
  const testApp = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "documents-test-session-secret" },
    storage: {
      async put(key, buffer) { files.set(key, buffer); },
      async get(key) { return Readable.from([files.get(key)!]); },
      async exists(key) { return files.has(key); },
    },
  });
  db = testApp.db;
  await db.query(
    `INSERT INTO users (id, email, name, roles) VALUES
       (1, 'officer@xu.edu.ph', 'Officer', ARRAY['officer']),
       (2, 'head@xu.edu.ph', 'Head', ARRAY['member']),
       (3, 'member@xu.edu.ph', 'Member', ARRAY['member'])`,
  );
  await db.query("INSERT INTO terms (id, label, is_current) VALUES (1, 'Current term', true)");
  async function login(name: string) {
    const agent = request.agent(testApp.app).set("X-OrgTrack", "1");
    await agent.post("/api/auth/dev-login").send({ email: `${name}@xu.edu.ph` }).expect(200);
    return agent;
  }
  [officer, head, member] = await Promise.all([login("officer"), login("head"), login("member")]);
});

afterAll(async () => {
  await db?.close();
});

async function newProject() {
  const { body } = await officer.post(projects).send({ title: "Event", headId: 2 }).expect(201);
  return { id: body.id as number, url: `${projects}/${body.id}/documents` };
}

function upload(agent: ReturnType<typeof request.agent>, url: string, docType: string) {
  return agent.post(url).field("docType", docType).attach("file", pdf, "document.pdf");
}

test("increments versions, supersedes a locked version and logs each upload", async () => {
  const { id, url } = await newProject();
  const { body: first } = await upload(head, url, "budget_proposal").expect(201);
  expect(first).toMatchObject({
    projectId: id, docType: "budget_proposal", stage: "pre", version: 1, auditStatus: "pending",
    locked: false, superseded: false, uploadedBy: { id: 2 },
  });
  await db.query(
    "UPDATE documents SET locked = true, audit_status = 'audited', audited_by = 1, audited_at = now() WHERE id = $1",
    [first.id],
  );
  const { body: second } = await upload(officer, url, "budget_proposal").expect(201);
  expect(second).toMatchObject({ version: 2, auditStatus: "pending", superseded: false });
  const { body: history } = await member.get(url).query({ docType: "budget_proposal" }).expect(200);
  expect(history).toEqual([
    second,
    expect.objectContaining({
      version: 1, locked: true, superseded: true, file: first.file, auditedBy: expect.objectContaining({ id: 1 }),
    }),
  ]);
  await member.get(first.file.url).expect(200);
  await head.delete(url).expect(404);
  const { body: logs } = await head.get(`${projects}/${id}/edit-logs`).expect(200);
  expect(logs.items.map(({ note }: { note: string }) => note)).toEqual(expect.arrayContaining([
    "UPLOAD · budget_proposal v1", "UPLOAD · budget_proposal v2",
  ]));
});

test("serializes parallel uploads to the same slot", async () => {
  const { url } = await newProject();
  await Promise.all([
    upload(officer, url, "project_proposal").expect(201),
    upload(head, url, "project_proposal").expect(201),
  ]);
  const { body } = await officer.get(url).query({ docType: "project_proposal" }).expect(200);
  expect(body.map(({ version, superseded }: { version: number; superseded: boolean }) =>
    [version, superseded])).toEqual([[2, false], [1, true]]);
});

test("applies stage and project status rules", async () => {
  const { id, url } = await newProject();
  await officer.get(url).query({ docType: "evaluation" }).expect(200, []);
  await upload(officer, url, "liquidation_report").expect(409);
  const { body: pre } = await upload(officer, url, "project_proposal").expect(201);
  expect(pre).toMatchObject({ stage: "pre", auditStatus: "not_required" });
  const project = `${projects}/${id}`;
  expect((await officer.get(project).expect(200)).body.status).toBe("pre_event");
  await upload(officer, url, "liquidation_report").expect(409);
  await db.query("UPDATE projects SET status = 'approved' WHERE id = $1", [id]);
  const { body: post } = await upload(officer, url, "liquidation_report").expect(201);
  expect(post).toMatchObject({ stage: "post", version: 1, auditStatus: "pending" });
  expect((await officer.get(project).expect(200)).body.status).toBe("post_event");
  await upload(officer, url, "evaluation").expect(201);
  for (const status of ["cancelled", "cleared"]) {
    await db.query("UPDATE projects SET status = $2 WHERE id = $1", [id, status]);
    await upload(officer, url, "project_proposal").expect(409);
  }
});

test("rejects uploads by non-editors and hides Student Agreement files across versions", async () => {
  const { url } = await newProject();
  await upload(member, url, "student_agreement").expect(403);
  const { body: first } = await upload(head, url, "student_agreement").expect(201);
  const { body: second } = await upload(officer, url, "student_agreement").expect(201);
  const query = { docType: "student_agreement" };
  await head.get(url).query(query).expect(200, [second, { ...first, superseded: true }]);
  await member.get(url).query(query).expect(200, [
    { ...second, file: null },
    { ...first, file: null, superseded: true },
  ]);
  const { body: proposal } = await upload(head, url, "project_proposal").expect(201);
  await member.get(url).expect(200, [
    proposal,
    { ...second, file: null },
    { ...first, file: null, superseded: true },
  ]);
  await member.get(first.file.url).expect(403);
  await member.get(second.file.url).expect(403);
});

test("validates document types, files and the project", async () => {
  const { url } = await newProject();
  await upload(officer, url, "toString").expect(400);
  await officer.get(url).query({ docType: "toString" }).expect(400);
  await officer.get(`${projects}/2147483647/documents`).query({ docType: "evaluation" }).expect(404);
  await officer.post(url).field("docType", "project_proposal")
    .attach("file", Buffer.from("invalid"), "document.pdf").expect(415);
  await officer.post(url).field("docType", "project_proposal").expect(400);
  await officer.get(url).query({ docType: "project_proposal" }).expect(200, []);
});
