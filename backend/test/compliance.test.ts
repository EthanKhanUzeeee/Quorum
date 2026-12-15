import request from "supertest";
import { expect, test } from "vitest";
import { createTestApp } from "./helpers/index.js";

test("places term projects once in priority order and reports progress for their current stage", async () => {
  const { app, db } = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "compliance-test-fixture" },
  });
  try {
    await db.query("INSERT INTO users (id, email, name, roles) VALUES (1, 'member@xu.edu.ph', 'Member', ARRAY['member'])");
    await db.query("INSERT INTO terms (id, label, is_current) VALUES (1, 'Current', true), (2, 'Previous', false)");
    await db.query(`INSERT INTO projects (id, term_id, title, created_by, status) VALUES
      (1, 1, 'Draft', 1, 'draft'), (2, 1, 'Budget pending', 1, 'pre_event'),
      (3, 1, 'Signatures missing', 1, 'pre_event'), (4, 1, 'Approved', 1, 'approved'),
      (5, 1, 'Cleared', 1, 'cleared'), (6, 1, 'Cancelled', 1, 'cancelled'),
      (7, 2, 'Previous term', 1, 'draft')`);
    const fileId = "12345678-1234-4000-8000-123456789abc";
    await db.query(`INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by)
      VALUES ($1, 'document', 'document.pdf', 'application/pdf', 12, 1)`, [fileId]);
    await db.query(`INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status) VALUES
      (2, 'pre', 'budget_proposal', 1, $1, 1, 'pending'),
      (3, 'pre', 'project_proposal', 1, $1, 1, 'not_required'),
      (3, 'pre', 'student_agreement', 1, $1, 1, 'not_required'),
      (3, 'pre', 'budget_proposal', 1, $1, 1, 'pending'),
      (3, 'pre', 'budget_proposal', 2, $1, 1, 'audited'),
      (5, 'post', 'liquidation_report', 1, $1, 1, 'audited'),
      (5, 'post', 'documentation_report', 1, $1, 1, 'not_required'),
      (5, 'post', 'evaluation', 1, $1, 1, 'not_required'),
      (6, 'pre', 'budget_proposal', 1, $1, 1, 'pending')`, [fileId]);
    await db.query(`INSERT INTO signatures (project_id, package, signatory, signed_on, logged_by) VALUES
      (3, 'pre', 'president', '2026-12-12', 1), (3, 'pre', 'osa_coordinator', '2026-12-12', 1),
      (5, 'post', 'president', '2026-12-12', 1), (5, 'post', 'moderator', '2026-12-12', 1),
      (5, 'post', 'osa_coordinator', '2026-12-12', 1)`);
    await db.query(`INSERT INTO extractions (project_id, kind, status, created_by, data)
      VALUES (5, 'liquidation', 'confirmed', 1, '{"rows":[]}')`);

    await request(app).get("/api/compliance").expect(401);
    const member = request.agent(app).set("X-OrgTrack", "1");
    await member.post("/api/auth/dev-login").send({ email: "member@xu.edu.ph" }).expect(200);
    const { body } = await member.get("/api/compliance").expect(200);
    expect(body.columns).toMatchObject([
      { key: "pre_docs", label: "Pre-event docs", projects: [{ id: 1, segments: { done: 0, waiting: 7, total: 7 } }] },
      { key: "to_audit", label: "To audit", projects: [{
        id: 2, nextStep: "AUDIT · Budget proposal", segments: { done: 1, waiting: 6, total: 7 },
      }] },
      { key: "signatures", label: "Signatures", projects: [{
        id: 3, nextStep: "SIGN · Moderator", segments: { done: 6, waiting: 1, total: 7 },
        progress: { preDocs: 3, postDocs: 0, signaturesPre: 2, signaturesPost: 0 },
      }] },
      { key: "post_docs", label: "Post-event", projects: [{
        id: 4, nextStep: "UPLOAD · Liquidation report", segments: { done: 0, waiting: 8, total: 8 },
      }] },
      { key: "cleared", label: "Cleared", projects: [{
        id: 5, nextStep: "CLEARED", segments: { done: 8, waiting: 0, total: 8 },
      }] },
    ]);
    await member.get("/api/compliance?termId=0").expect(400);
    const { body: previous } = await member.get("/api/compliance?termId=2").expect(200);
    expect(previous.columns.flatMap((column: { projects: unknown[] }) => column.projects))
      .toEqual([expect.objectContaining({ id: 7 })]);
  } finally {
    await db.close();
  }
});
