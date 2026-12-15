import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "../src/db/index.js";
import { postEntries } from "../src/services/ledger-service.js";
import type { PostEntryInput } from "../src/services/ledger-service.js";
import { createTestApp } from "./helpers/index.js";

let db: Database;
let app: Awaited<ReturnType<typeof createTestApp>>["app"];
let treasurer: ReturnType<typeof request.agent>;
let reader: ReturnType<typeof request.agent>;
const entries = "/api/ledger/entries";
const summary = "/api/ledger/summary";
const headerReceipt = "10000000-0000-0000-0000-000000000001";
const lineReceipt = "10000000-0000-0000-0000-000000000002";
const missingReceipt = "10000000-0000-0000-0000-000000000003";
const entryFields = {
  entryType: "addition", category: "dues", description: "Membership payment", occurredOn: "2026-08-03",
};

beforeAll(async () => {
  ({ db, app } = await createTestApp({
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "ledger-test-value" },
  }));
  await db.query(
    `INSERT INTO users (id, email, name, roles) VALUES
       (1, 'treasurer@xu.edu.ph', 'Treasurer', ARRAY['treasurer']),
       (2, 'reader@xu.edu.ph', 'Reader', ARRAY['admin', 'member'])`,
  );
  await db.query(
    `INSERT INTO terms (id, label, starts_on, ends_on) VALUES
       (1, 'Fall', '2026-08-03', '2026-12-19'), (2, 'Spring', '2027-01-12', '2027-05-30')`,
  );
  await db.query(
    `INSERT INTO projects (id, term_id, title, created_by) VALUES
       (1, 1, 'Softball Clinic', 2), (2, 2, 'Fall Tryouts', 2)`,
  );
  await db.query(
    `INSERT INTO files (id, storage_key, original_name, mime, size_bytes, uploaded_by) VALUES
       ($1, 'header', 'receipt.pdf', 'application/pdf', 20, 1),
       ($2, 'line', 'bat.png', 'image/png', 30, 1)`,
    [headerReceipt, lineReceipt],
  );
  async function login(name: string) {
    const agent = request.agent(app).set("X-OrgTrack", "1");
    await agent.post("/api/auth/dev-login").send({ email: `${name}@xu.edu.ph` }).expect(200);
    return agent;
  }
  [treasurer, reader] = await Promise.all([login("treasurer"), login("reader")]);
});

afterAll(async () => {
  await db?.close();
});

test("requires an active session to read and a treasurer role to post or reverse", async () => {
  const unauthenticated = request(app);
  await unauthenticated.get(summary).expect(401);
  await unauthenticated.get(entries).expect(401);
  await unauthenticated.get(`${entries}/1`).expect(401);
  const denied = await reader.post(entries).send({ ...entryFields, amountCentavos: 1 }).expect(403);
  expect(denied.body.error.code).toBe("FORBIDDEN");
  await reader.post(`${entries}/1/reverse`).send({ reason: "Denied" }).expect(403);
  const empty = await reader.get(summary).expect(200);
  expect(empty.body).toEqual({
    balanceCentavos: 0, reservedCentavos: 0, availableCentavos: 0, entryCount: 0, lastEntryAt: null,
  });
});

test("chains ten mixed entries and allows a negative balance", async () => {
  const { body: startingSummary } = await reader.get(summary).expect(200);
  let balance = startingSummary.balanceCentavos;
  const posted = [];
  for (let index = 0; index < 10; index++) {
    const deduction = index % 2 === 0;
    const amountCentavos = index === 0 ? Math.abs(balance) + 100 : index + 1;
    const { body } = await treasurer.post(entries).send({
      ...entryFields, entryType: deduction ? "deduction" : "addition",
      description: `Chain test posting ${index}`, amountCentavos,
    }).expect(201);
    expect(body.balanceBeforeCentavos).toBe(balance);
    balance += deduction ? -amountCentavos : amountCentavos;
    expect(body.balanceAfterCentavos).toBe(balance);
    posted.push(body);
  }
  expect(posted[0].balanceAfterCentavos).toBeLessThan(0);
  const list = await reader.get(entries).query({ q: "Chain test posting" }).expect(200);
  expect(list.body.items).toEqual([...posted].reverse());
  const latest = await reader.get(summary).expect(200);
  expect(latest.body).toMatchObject({
    balanceCentavos: balance, availableCentavos: balance, entryCount: startingSummary.entryCount + 10,
    lastEntryAt: posted.at(-1).confirmedAt,
  });
  const { rows: [state] } = await db.query<{ balance_centavos: string }>(
    "SELECT balance_centavos::text FROM ledger_state WHERE id = 1",
  );
  expect(Number(state.balance_centavos)).toBe(balance);
});

test("derives the entry total and returns itemized lines and receipt references", async () => {
  const line = { particular: "Rental bat 100%", quantity: "3", unitPriceCentavos: 10, receiptFileId: lineReceipt };
  const { body } = await treasurer.post(entries).send({
    ...entryFields, category: "equipment", projectId: 1, receiptFileId: headerReceipt,
    lines: [line, { particular: "Tape", quantity: 0.5, unitPriceCentavos: 3 }],
  }).expect(201);
  expect(body).toMatchObject({
    amountCentavos: 32, project: { id: 1, title: "Softball Clinic" }, lineCount: 2, hasReceipt: true,
    confirmedBy: { id: 1, name: "Treasurer", email: "treasurer@xu.edu.ph" },
    reversesEntryId: null, reversedByEntryId: null,
  });
  expect(body.balanceAfterCentavos).toBe(body.balanceBeforeCentavos + 32);
  expect(body.confirmedAt).toBe(new Date(body.confirmedAt).toISOString());
  const detail = await reader.get(`${entries}/${body.id}`).expect(200);
  expect(detail.body).toEqual({
    ...body,
    createdBy: body.confirmedBy,
    extractionId: null,
    receipt: { id: headerReceipt, name: "receipt.pdf", mime: "application/pdf", sizeBytes: 20, url: `/api/files/${headerReceipt}` },
    lines: [
      {
        position: 1, particular: line.particular, quantity: "3.00", unitPriceCentavos: 10, amountCentavos: 30,
        receipt: { id: lineReceipt, name: "bat.png", mime: "image/png", sizeBytes: 30, url: `/api/files/${lineReceipt}` },
      },
      { position: 2, particular: "Tape", quantity: "0.50", unitPriceCentavos: 3, amountCentavos: 2, receipt: null },
    ],
  });

  const lineOnly = await treasurer.post(entries).send({ ...entryFields, lines: [line], amountCentavos: 30 }).expect(201);
  expect(lineOnly.body.hasReceipt).toBe(true);
  const search = await reader.get(entries).query({ q: "bat 100%" }).expect(200);
  expect(search.body.items).toEqual([lineOnly.body, body]);
  const wildcard = await reader.get(entries).query({ q: "bat 100_" }).expect(200);
  expect(wildcard.body.total).toBe(0);
});

test("validates manual amount, line values, references, dates, and pagination", async () => {
  const start = await reader.get(summary).expect(200);
  const line = { particular: "Item", quantity: "2.00", unitPriceCentavos: 10 };
  const invalidEntries: [object, string][] = [
    [{}, "amountCentavos"],
    [{ amountCentavos: 0, lines: [] }, "amountCentavos"],
    [{ amountCentavos: 1.5 }, "amountCentavos"],
    [{ amountCentavos: 19, lines: [line] }, "amountCentavos"],
    [{ lines: [{ ...line, unitPriceCentavos: 0 }] }, "amountCentavos"],
    [{ lines: [{ ...line, quantity: "0" }] }, "lines.0.quantity"],
    [{ lines: [{ ...line, quantity: "2.001" }] }, "lines.0.quantity"],
    [{ lines: [{ ...line, quantity: "100000000" }] }, "lines.0.quantity"],
    [{ lines: [{ ...line, unitPriceCentavos: -1 }] }, "lines.0.unitPriceCentavos"],
    [{ amountCentavos: 1, category: "reversal" }, "category"],
    [{ amountCentavos: 1, occurredOn: "2026-02-30" }, "occurredOn"],
    [{ amountCentavos: 1, projectId: 99 }, "projectId"],
    [{ amountCentavos: 1, receiptFileId: missingReceipt }, "receiptFileId"],
    [{ lines: [line, { ...line, receiptFileId: missingReceipt }] }, "lines.1.receiptFileId"],
  ];
  for (const [patch, field] of invalidEntries) {
    const { body } = await treasurer.post(entries).send({ ...entryFields, ...patch }).expect(400);
    expect(body.error).toMatchObject({ code: "VALIDATION", fields: { [field]: expect.any(String) } });
  }
  await reader.get(entries).query({ pageSize: 101 }).expect(400);
  await reader.get(entries).query({ from: "yesterday" }).expect(400);
  await reader.get(`${entries}/999999`).expect(404);
  const end = await reader.get(summary).expect(200);
  expect(end.body).toEqual(start.body);
});

test("filters by project term or inclusive dates and paginates after filtering", async () => {
  const add = (occurredOn: string, fields = {}) => treasurer.post(entries).send({
    ...entryFields, description: "Special filter test", amountCentavos: 10, occurredOn, ...fields,
  }).expect(201);
  const linked = await add("2027-01-20", { projectId: 1 });
  const atStart = await add("2026-08-03");
  const atEnd = await add("2026-12-19", { entryType: "deduction", category: "equipment" });
  await add("2026-11-21", { projectId: 2 });
  await add("2026-08-02");

  const termFilter = { termId: 1, q: "SPECIAL FILTER" };
  const newest = await reader.get(entries).query({ ...termFilter, pageSize: 2 }).expect(200);
  expect(newest.body).toEqual({ items: [atEnd.body, atStart.body], total: 3, page: 1, pageSize: 2 });
  const older = await reader.get(entries).query({ ...termFilter, page: 2, pageSize: 2 }).expect(200);
  expect(older.body).toEqual({ items: [linked.body], total: 3, page: 2, pageSize: 2 });
  const exhausted = await reader.get(entries).query({ ...termFilter, page: 3, pageSize: 2 }).expect(200);
  expect(exhausted.body).toEqual({ items: [], total: 3, page: 3, pageSize: 2 });
  const dated = await reader.get(entries).query({
    ...termFilter, type: "deduction", category: "equipment", from: "2026-12-19", to: "2026-12-19",
  }).expect(200);
  expect(dated.body.items).toEqual([atEnd.body]);
  const project = await reader.get(entries).query({ projectId: 1, q: "softball clinic", from: "2027-01-20" }).expect(200);
  expect(project.body.items).toEqual([linked.body]);
});

test("summary subtracts only active reserves", async () => {
  await db.query(`INSERT INTO reserves (project_id, amount_centavos, status) VALUES
    (1, 10000, 'active'), (2, 20000, 'released')`);
  const { body } = await reader.get(summary).expect(200);
  expect(body.reservedCentavos).toBe(10000);
  expect(body.availableCentavos).toBe(body.balanceCentavos - 10000);
  expect(body.availableCentavos).toBeLessThan(0);
});

test("a reversal mirrors the amount, points to its original, and cannot be repeated or reversed", async () => {
  const original = await treasurer.post(entries).send({ ...entryFields, amountCentavos: 42, projectId: 1 }).expect(201);
  const reverse = `${entries}/${original.body.id}/reverse`;
  await treasurer.post(reverse).send({ reason: "  " }).expect(400);
  await treasurer.post(`${entries}/999999/reverse`).send({ reason: "Missing entry" }).expect(404);
  const { body } = await treasurer.post(reverse).send({ reason: "Duplicate transaction" }).expect(201);
  expect(body).toMatchObject({
    entryType: "deduction", amountCentavos: 42, category: "reversal", project: original.body.project,
    description: `Reversal of #${original.body.id} · Duplicate transaction`,
    reversesEntryId: original.body.id, reversedByEntryId: null, lineCount: 0, hasReceipt: false,
    balanceBeforeCentavos: original.body.balanceAfterCentavos, balanceAfterCentavos: original.body.balanceBeforeCentavos,
  });
  await treasurer.post(reverse).send({ reason: "Try again" }).expect(409);
  await treasurer.post(`${entries}/${body.id}/reverse`).send({ reason: "Undo the reversal" }).expect(409);
  const list = await reader.get(entries).query({ pageSize: 2 }).expect(200);
  expect(list.body.items).toEqual([body, { ...original.body, reversedByEntryId: body.id }]);
});

test("postEntries works in a caller transaction and keeps batch lines and balance atomic", async () => {
  const { body: before } = await reader.get(summary).expect(200);
  const batch = [
    {
      ...entryFields, entryType: "addition", category: "fundraising", projectId: 1, createdById: 2, confirmedById: 1,
      lines: [{ particular: "Funds from participants", quantity: "2.00", unitPriceCentavos: 50 }],
    },
    {
      ...entryFields, entryType: "deduction", category: "project_expense", projectId: 1, createdById: 2, confirmedById: 1,
      lines: [{ particular: "Snacks", quantity: "4", unitPriceCentavos: 10 }],
    },
  ] satisfies PostEntryInput[];
  await expect(postEntries(db, batch)).rejects.toThrow(/transaction/i);
  await expect(db.tx(async (q) => {
    await postEntries(q, batch);
    throw new Error("Caller rolled back");
  })).rejects.toThrow("Caller rolled back");
  expect((await reader.get(summary).expect(200)).body).toEqual(before);

  await db.tx(async (q) => {
    const addition = { ...batch[0], lines: [] };
    await expect(postEntries(q, [
      { ...addition, amountCentavos: Math.abs(before.balanceCentavos) + 1 },
      { ...addition, amountCentavos: Number.MAX_SAFE_INTEGER },
    ])).rejects.toMatchObject({ issues: [{ path: ["amountCentavos"] }] });
  });
  expect((await reader.get(summary).expect(200)).body).toEqual(before);

  const [funds, expense] = await db.tx(async (q) => {
    const { rows: [{ id }] } = await q.query<{ id: number }>(
      `INSERT INTO extractions (project_id, kind, data, created_by)
       VALUES (1, 'liquidation', '{"rows":[]}', 2) RETURNING id`,
    );
    return postEntries(q, batch.map((input) => ({ ...input, extractionId: id })));
  });
  expect(funds).toMatchObject({ balanceBeforeCentavos: before.balanceCentavos, amountCentavos: 100, lineCount: 1 });
  expect(expense).toMatchObject({
    balanceBeforeCentavos: funds.balanceAfterCentavos, balanceAfterCentavos: before.balanceCentavos + 60,
    amountCentavos: 40, lineCount: 1,
  });
  const detail = await reader.get(`${entries}/${expense.id}`).expect(200);
  expect(detail.body).toMatchObject({
    extractionId: expect.any(Number), createdBy: { id: 2 }, confirmedBy: { id: 1 }, lines: [{ particular: "Snacks" }],
  });
});
