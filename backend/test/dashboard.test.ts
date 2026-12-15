import request from "supertest";
import { expect, test, vi } from "vitest";
import { createTestApp } from "./helpers/index.js";

test("combines the Manila agenda, project cards, compliance and latest ledger entries", async () => {
  const { app, db } = await createTestApp({
    seed: true,
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "dashboard-test-fixture" },
  });
  try {
    vi.setSystemTime(new Date("2026-12-14T16:00:00Z"));
    await db.query(`INSERT INTO projects (id, term_id, title, starts_on, status, head_id, co_head_id, created_by) VALUES
      (3, 2, 'Yesterday in Manila', '2026-12-14', 'draft', 4, NULL, 3),
      (4, 2, 'Today in Manila', '2026-12-15', 'pre_event', NULL, 4, 3),
      (5, 2, 'Awaiting signatures', '2026-12-16', 'pre_event', 3, 4, 3),
      (6, 2, 'Cancelled', '2026-12-17', 'cancelled', 4, NULL, 3),
      (7, 2, 'Approved', '2026-12-18', 'approved', 3, NULL, 3),
      (8, 1, 'Other term', '2026-12-19', 'post_event', 4, NULL, 3),
      (9, 2, 'Unscheduled', NULL, 'draft', 4, NULL, 3)`);
    const fileId = "12345678-1234-4000-8000-123456789abc";
    await db.query(`INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by)
      VALUES ($1, 'test-document', 'document.pdf', 'application/pdf', 12, 3)`, [fileId]);
    await db.query(`INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status) VALUES
      (4, 'pre', 'budget_proposal', 1, $1, 3, 'pending'),
      (5, 'pre', 'project_proposal', 1, $1, 3, 'not_required'),
      (5, 'pre', 'student_agreement', 1, $1, 3, 'not_required'),
      (5, 'pre', 'budget_proposal', 1, $1, 3, 'audited')`, [fileId]);
    await db.query(`INSERT INTO signatures (project_id, package, signatory, signed_on, logged_by) VALUES
      (5, 'pre', 'president', '2026-12-15', 3)`);

    await request(app).get("/api/dashboard").expect(401);
    const treasurer = request.agent(app).set("X-OrgTrack", "1");
    await treasurer.post("/api/auth/dev-login").send({ email: "treasurer.sample@my.xu.edu.ph" }).expect(200);
    for (let entry = 0; entry < 5; entry++) {
      await treasurer.post("/api/ledger/entries").send({
        entryType: "addition", category: "dues", description: "Test dues",
        occurredOn: "2026-12-15", amountCentavos: 100,
      }).expect(201);
    }

    const member = request.agent(app).set("X-OrgTrack", "1");
    await member.post("/api/auth/dev-login").send({ email: "member.sample@my.xu.edu.ph" }).expect(200);
    const { body } = await member.get("/api/dashboard").expect(200);
    const { body: summary } = await member.get("/api/ledger/summary").expect(200);
    const { body: entries } = await member.get("/api/ledger/entries?pageSize=5").expect(200);
    const { body: currentTerm } = await member.get("/api/terms/current").expect(200);
    const { body: cards } = await member.get("/api/projects").expect(200);
    const card = (id: number) => cards.items.find((project: { id: number }) => project.id === id);
    expect(body).toEqual({
      summary,
      currentTerm,
      projectsByStatus: { draft: 3, pre_event: 2, approved: 1, post_event: 0, cleared: 0, cancelled: 1 },
      toAuditCount: 1,
      missingSignatures: 2,
      recentEntries: entries.items,
      myProjects: [8, 5, 4, 3, 9].map(card),
      upcoming: [4, 5, 6, 7, 8].map(card),
    });
    expect(body.recentEntries).toHaveLength(5);

    await db.query(`INSERT INTO documents (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status) VALUES
      (4, 'pre', 'project_proposal', 1, $1, 3, 'not_required'),
      (4, 'pre', 'student_agreement', 1, $1, 3, 'not_required'),
      (4, 'pre', 'budget_proposal', 2, $1, 3, 'audited')`, [fileId]);
    await db.query(`INSERT INTO signatures (project_id, package, signatory, signed_on, logged_by) VALUES
      (4, 'pre', 'president', '2026-12-15', 3)`);
    const { body: twoAwaitingSignatures } = await member.get("/api/dashboard").expect(200);
    expect(twoAwaitingSignatures.missingSignatures).toBe(4);

    await db.query("UPDATE terms SET is_current = false WHERE is_current");
    const { body: noCurrentTerm } = await member.get("/api/dashboard").expect(200);
    expect(noCurrentTerm).toMatchObject({
      currentTerm: null,
      projectsByStatus: { draft: 0, pre_event: 0, approved: 0, post_event: 0, cleared: 0, cancelled: 0 },
      toAuditCount: 0,
      missingSignatures: 0,
    });
  } finally {
    vi.useRealTimers();
    await db.close();
  }
});
