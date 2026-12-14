import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import request from "supertest";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { Database } from "../src/db/index.js";
import { LocalStorage } from "../src/storage/local-storage.js";
import { R2Storage } from "../src/storage/r2-storage.js";
import { createTestApp } from "./helpers/index.js";

let directory: string;
let storage: LocalStorage;
let app: Awaited<ReturnType<typeof createTestApp>>["app"];
let db: Database;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "orgtrack-files-"));
  storage = new LocalStorage(directory);
  ({ app, db } = await createTestApp({
    storage,
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "files-test-session-secret" },
  }));
  await db.query(`INSERT INTO users (email, roles) VALUES
    ('officer@xu.edu.ph', ARRAY['officer']),
    ('head@xu.edu.ph', ARRAY['member']),
    ('cohead@xu.edu.ph', ARRAY['member']),
    ('otherhead@xu.edu.ph', ARRAY['member']),
    ('member@xu.edu.ph', ARRAY['member'])`);
  await db.query("INSERT INTO terms (label) VALUES ('Test Term')");
  await db.query(`INSERT INTO projects (term_id, title, created_by, head_id, co_head_id)
    SELECT t.id, 'Project A', officer.id, head.id, cohead.id
      FROM terms t, users officer, users head, users cohead
     WHERE officer.email = 'officer@xu.edu.ph' AND head.email = 'head@xu.edu.ph'
       AND cohead.email = 'cohead@xu.edu.ph'
    UNION ALL
    SELECT t.id, 'Project B', officer.id, head.id, NULL
      FROM terms t, users officer, users head
     WHERE officer.email = 'officer@xu.edu.ph' AND head.email = 'otherhead@xu.edu.ph'`);
});

afterAll(async () => {
  try {
    await db?.close();
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
});

async function signIn(name: string) {
  const api = request.agent(app).set("X-OrgTrack", "1");
  await api.post("/api/auth/dev-login").send({ email: `${name}@xu.edu.ph` }).expect(200);
  return api;
}

test("uploads a file and streams the original bytes to a signed-in member", async () => {
  const officer = await signIn("officer");
  const member = await signIn("member");
  const content = "name,amount\nProject A,123\n";
  const bytes = Buffer.from(content);
  await request(app).post("/api/files").set("X-OrgTrack", "1").attach("file", bytes, "roster.csv").expect(401);
  await member.post("/api/files").attach("file", bytes, "roster.csv").expect(403);
  const { body: file } = await officer.post("/api/files")
    .attach("file", bytes, { filename: "roster.csv", contentType: "text/html" })
    .expect(201);
  expect(file).toEqual({
    id: expect.any(String),
    name: "roster.csv",
    mime: "text/csv",
    sizeBytes: bytes.length,
    url: `/api/files/${file.id}`,
  });
  const { rows } = await db.query<{ storage_key: string }>(
    "SELECT storage_key FROM files WHERE id = $1 AND uploaded_by = (SELECT id FROM users WHERE email = $2)",
    [file.id, "officer@xu.edu.ph"],
  );
  expect(rows[0].storage_key).toMatch(new RegExp(`^\\d{4}/\\d{2}/${file.id}\\.csv$`));
  await expect(storage.exists(rows[0].storage_key)).resolves.toBe(true);
  await request(app).get(file.url).expect(401);
  await member.get(file.url)
    .expect("Content-Type", "text/csv")
    .expect("Content-Disposition", 'inline; filename="roster.csv"')
    .expect("X-Content-Type-Options", "nosniff")
    .expect("Cache-Control", "private, no-store")
    .expect(200, content);
});

test("rejects oversized and mismatched uploads and accepts exactly 10 MB", async () => {
  const officer = await signIn("officer");
  const limit = 10 * 1024 * 1024;
  const large = await officer.post("/api/files")
    .attach("file", Buffer.alloc(limit + 1, "a"), "large.csv").expect(413);
  expect(large.body.error.code).toBe("FILE_TOO_LARGE");
  const renamed = await officer.post("/api/files")
    .attach("file", Buffer.from("MZ\0fake executable"), "renamed.pdf").expect(415);
  expect(renamed.body.error.code).toBe("UNSUPPORTED_TYPE");
  await officer.post("/api/files").attach("file", Buffer.alloc(limit, "a"), "limit.csv").expect(201);
});

test("limits a Student Agreement to officer-level users and its project's heads", async () => {
  const head = await signIn("head");
  const coHead = await signIn("cohead");
  const otherHead = await signIn("otherhead");
  const member = await signIn("member");
  const officer = await signIn("officer");

  const pdf = Buffer.from("%PDF-1.7\n");
  const { body: file } = await head.post("/api/files").attach("file", pdf, "agreement.pdf").expect(201);
  await coHead.post("/api/files").attach("file", pdf, "draft.pdf").expect(201);

  await db.query(`INSERT INTO documents
    (project_id, stage, doc_type, version, file_id, uploaded_by, audit_status)
    SELECT p.id, 'pre', 'student_agreement', 1, f.id, f.uploaded_by, 'not_required'
      FROM projects p, files f WHERE p.title = 'Project A' AND f.id = $1`, [file.id]);

  const forbidden = await member.get(file.url).expect(403);
  expect(forbidden.body.error.code).toBe("FORBIDDEN");
  await otherHead.get(file.url).expect(403);
  await head.get(file.url).expect("Content-Type", "application/pdf").expect(200);
  await coHead.get(file.url).expect(200);
  await officer.get(file.url).expect(200);
});

test("rejects traversal keys for all local storage methods", async () => {
  for (const key of ["../escape.pdf", "year/../escape.pdf", "..\\escape.pdf", "a..b.pdf"]) {
    await expect(storage.put(key, Buffer.from("%PDF"), "application/pdf")).rejects.toThrow("Invalid storage key");
    await expect(storage.get(key)).rejects.toThrow("Invalid storage key");
    await expect(storage.exists(key)).rejects.toThrow("Invalid storage key");
  }
});

test("uses private R2 object commands and returns a stream through a mocked client", async () => {
  const send = vi.fn();
  const r2 = new R2Storage({ send }, "private-bucket");
  const key = "2026/12/example.pdf";
  const bytes = Buffer.from("%PDF");
  const stream = Readable.from(bytes);
  const missing = new S3ServiceException({
    name: "NotFound", $fault: "client", $metadata: { httpStatusCode: 404 },
  });
  send.mockResolvedValueOnce({})
    .mockResolvedValueOnce({ Body: stream })
    .mockResolvedValueOnce({})
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing);

  await r2.put(key, bytes, "application/pdf");
  await expect(r2.get(key)).resolves.toBe(stream);
  await expect(r2.exists(key)).resolves.toBe(true);
  await expect(r2.exists("missing")).resolves.toBe(false);
  await expect(r2.get("missing")).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

  const [put, get, head] = send.mock.calls.map(([command]) => command);
  expect(put).toBeInstanceOf(PutObjectCommand);
  expect(put.input).toEqual({ Bucket: "private-bucket", Key: key, Body: bytes, ContentType: "application/pdf" });
  expect(get).toBeInstanceOf(GetObjectCommand);
  expect(get.input).toEqual({ Bucket: "private-bucket", Key: key });
  expect(head).toBeInstanceOf(HeadObjectCommand);
  expect(head.input).toEqual({ Bucket: "private-bucket", Key: key });
});

test("keeps non-ASCII filenames readable", async () => {
  const officer = await signIn("officer");
  const { body } = await officer.post("/api/files")
    .attach("file", Buffer.from("a,b\n1,2\n"), "Peña – roster.csv")
    .expect(201);
  expect(body.name).toBe("Peña – roster.csv");
});
