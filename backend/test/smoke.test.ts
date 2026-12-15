import { Readable } from "node:stream";
import request from "supertest";
import { expect, test } from "vitest";
import { createTestApp } from "./helpers/index.js";

test("sample users can read the seeded API and member writes respect role and head permissions", async () => {
  const files = new Map<string, Buffer>();
  const { app, db } = await createTestApp({
    seed: true,
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "smoke-test-fixture" },
    storage: {
      async put(key, buffer) { files.set(key, buffer); },
      async get(key) {
        const buffer = files.get(key);
        if (!buffer) throw new Error(`Missing test upload ${key}`);
        return Readable.from([buffer]);
      },
      async exists(key) { return files.has(key); },
    },
  });
  try {
    const login = async (email: string) => {
      const agent = request.agent(app).set("X-OrgTrack", "1");
      const { body } = await agent.post("/api/auth/dev-login").send({ email }).expect(200);
      expect(body.user.email).toBe(email);
      return agent;
    };
    const admin = await login("admin.sample@xu.edu.ph");
    const treasurer = await login("treasurer.sample@my.xu.edu.ph");
    const officer = await login("officer.sample@my.xu.edu.ph");
    const member = await login("member.sample@my.xu.edu.ph");

    // The SQL seed has no file or extraction, so create them through the API.
    const csv = Buffer.from("type,particular,category,quantity,unit_price\nexpense,Field rental,project_expense,1,200\n");
    const { body: document } = await officer.post("/api/projects/2/documents")
      .field("docType", "budget_proposal").attach("file", csv, "budget.csv").expect(201);
    const { body: extraction } = await officer.post(`/api/documents/${document.id}/extractions`)
      .send({ kind: "budget" }).expect(201);

    const readable = [
      "/api/health", "/api/auth/me", "/api/users/options", "/api/terms", "/api/terms/current",
      "/api/projects", "/api/projects/2", "/api/projects/2/edit-logs", "/api/projects/2/documents",
      document.file.url, "/api/templates/budget.xlsx", "/api/templates/liquidation.xlsx",
      `/api/extractions/${extraction.id}`, "/api/ledger/summary", "/api/ledger/entries", "/api/ledger/entries/1",
      "/api/compliance", "/api/dashboard",
    ];
    for (const agent of [admin, treasurer, officer, member]) {
      for (const url of readable) {
        await agent.get(url).expect(200);
      }
      await agent.get("/api/users").expect(agent === member ? 403 : 200);
    }

    const denied = [
      member.post("/api/users").send({ email: "new.sample@xu.edu.ph", roles: ["member"] }),
      member.post("/api/terms").send({ label: "New term" }),
      member.post("/api/projects").send({ title: "New project" }),
      member.post("/api/projects/2/documents").field("docType", "budget_proposal").attach("file", csv, "budget.csv"),
      member.post(`/api/documents/${document.id}/audit`).send({ decision: "rejected" }),
      member.put("/api/projects/2/signatures/pre/president").send({ signedOn: "2026-12-15" }),
      member.post(`/api/extractions/${extraction.id}/confirm`).send({ occurredOn: "2026-12-15" }),
      member.post("/api/ledger/entries").send({
        entryType: "addition", category: "dues", description: "Test dues",
        occurredOn: "2026-12-15", amountCentavos: 100,
      }),
    ];
    // The seeded member heads project 1 and is therefore allowed to upload files.
    await admin.patch("/api/projects/1/heads").send({ headId: null, coHeadId: null }).expect(200);
    denied.push(member.post("/api/files").attach("file", csv, "budget.csv"));
    for (const write of denied) {
      const { body } = await write.expect(403);
      expect(body.error.code).toBe("FORBIDDEN");
    }
  } finally {
    await db.close();
  }
});
