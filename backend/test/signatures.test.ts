import { Readable } from "node:stream";
import request from "supertest";
import { expect, test } from "vitest";
import { createTestApp } from "./helpers/index.js";

test("upserts and undoes signatures, and locks only the latest documents in the completed package", async () => {
  const files = new Map<string, Buffer>();
  const { app, db } = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "signature-test-fixture" },
    storage: {
      async put(key, bytes) { files.set(key, bytes); },
      async get(key) { return Readable.from([files.get(key)!]); },
      async exists(key) { return files.has(key); },
    },
  });
  try {
    await db.query(`INSERT INTO users (id, email, name, roles) VALUES
      (1, 'head@xu.edu.ph', 'Head', ARRAY['member']),
      (2, 'member@xu.edu.ph', 'Member', ARRAY['member'])`);
    await db.query("INSERT INTO terms (id, label) VALUES (1, 'Fall')");
    await db.query(`INSERT INTO projects (id, title, term_id, created_by, head_id, status)
      VALUES (1, 'Workshop', 1, 1, 1, 'post_event')`);
    const head = request.agent(app).set("X-OrgTrack", "1");
    const member = request.agent(app).set("X-OrgTrack", "1");
    await head.post("/api/auth/dev-login").send({ email: "head@xu.edu.ph" }).expect(200);
    await member.post("/api/auth/dev-login").send({ email: "member@xu.edu.ph" }).expect(200);

    const project = "/api/projects/1";
    const signatures = `${project}/signatures/post`;
    const signedOn = "2026-12-12";
    const photo = Buffer.from("89504e470d0a1a0a", "hex");
    for (const docType of ["liquidation_report", "liquidation_report", "documentation_report", "student_agreement"]) {
      await head.post(`${project}/documents`).field("docType", docType)
        .attach("file", Buffer.from("%PDF-1.7"), "document.pdf").expect(201);
    }
    await member.put(`${signatures}/moderator`).send({ signedOn }).expect(403);
    await member.delete(`${signatures}/moderator`).expect(403);
    const { body: first } = await head.put(`${signatures}/moderator`).field("signedOn", signedOn)
      .attach("photo", photo, "signed.png").expect(200);
    expect(first).toMatchObject({
      package: "post", signatory: "moderator", signedOn, loggedBy: { id: 1 },
      photo: { name: "signed.png", mime: "image/png", sizeBytes: photo.length },
    });
    await member.get(first.photo.url).expect(200).expect("Content-Type", "image/png");
    const { body: updated } = await head.put(`${signatures}/moderator`)
      .send({ signedOn: "2026-12-13", photoFileId: first.photo.id }).expect(200);
    expect(updated).toMatchObject({ signedOn: "2026-12-13", photo: first.photo });

    await head.put(`${signatures}/president`).send({ signedOn }).expect(200);
    await head.delete(`${signatures}/president`).expect(204);
    await head.put(`${signatures}/osa_coordinator`).send({ signedOn }).expect(200);
    const { body: before } = await member.get(project).expect(200);
    expect(before.signatures).toHaveLength(2);
    expect(before.documents.post.liquidation_report.locked).toBe(false);
    const agreementFile = (await head.get(project).expect(200)).body.documents.pre.student_agreement.file.id;
    await head.put(`${signatures}/president`).send({ signedOn, photoFileId: agreementFile }).expect(403);

    await head.put(`${signatures}/president`).send({ signedOn }).expect(200);
    const { body: after } = await member.get(project).expect(200);
    expect(after.signatures).toHaveLength(3);
    expect(after.documents.post).toMatchObject({
      liquidation_report: { locked: true, auditStatus: "pending" },
      documentation_report: { locked: false },
    });
    const { body: history } = await member.get(`${project}/documents?docType=liquidation_report`).expect(200);
    expect(history).toMatchObject([
      { version: 2, locked: true, superseded: false }, { version: 1, locked: false, superseded: true },
    ]);
    const { body: logs } = await member.get(`${project}/edit-logs`).expect(200);
    expect(logs.items.map(({ note }: { note: string }) => note).filter((note: string) => note.includes("SIGN")))
      .toEqual([
        "SIGN · post · president", "SIGN · post · osa_coordinator", "UNDO SIGN · post · president",
        "SIGN · post · president", "SIGN · post · moderator", "SIGN · post · moderator",
      ]);
  } finally {
    await db.close();
  }
});
