import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "../src/db/index.js";
import { createTestApp } from "./helpers/index.js";

let db: Database;
let agent: ReturnType<typeof request.agent>;
const entries = "/api/ledger/entries";

beforeAll(async () => {
  const fixture = await createTestApp({
    seed: true,
    authEnv: { DEV_LOGIN: "true", SESSION_SECRET: "ledger-concurrency-test-value" },
  });
  db = fixture.db;
  agent = request.agent(fixture.app).set("X-OrgTrack", "1");
  await agent.post("/api/auth/dev-login").send({ email: "treasurer.sample@my.xu.edu.ph" }).expect(200);
});

afterAll(async () => {
  await db?.close();
});

test("20 concurrent POSTs append a gap-free balance chain", async () => {
  const start = await agent.get("/api/ledger/summary").expect(200);
  const { body: { items: [last] } } = await agent.get(entries).query({ pageSize: 1 }).expect(200);
  const posted = await Promise.all(Array.from({ length: 20 }, (_, index) =>
    agent.post(entries).send({
      entryType: index % 2 === 0 ? "addition" : "deduction",
      amountCentavos: index + 1,
      category: "other",
      description: `Concurrent posting ${index}`,
      occurredOn: "2026-12-15",
    }).expect(201),
  ));

  const byId = posted.map(({ body }) => body).sort((a, b) => a.id - b.id);
  const result = await agent.get(entries).query({ pageSize: 20 }).expect(200);
  expect(result.body.items).toEqual([...byId].reverse());
  expect(result.body.total).toBe(start.body.entryCount + 20);

  let balance = start.body.balanceCentavos;
  for (const [index, entry] of byId.entries()) {
    expect(entry.id).toBe(last.id + index + 1);
    expect(entry.balanceBeforeCentavos).toBe(balance);
    balance += entry.entryType === "addition" ? entry.amountCentavos : -entry.amountCentavos;
    expect(entry.balanceAfterCentavos).toBe(balance);
  }
  const { rows: [state] } = await db.query<{ balance_centavos: string }>(
    "SELECT balance_centavos::text FROM ledger_state WHERE id = 1",
  );
  expect(Number(state.balance_centavos)).toBe(balance);
  expect(balance).toBe(start.body.balanceCentavos - 10);
});

test("concurrent reversal requests append exactly one compensating entry", async () => {
  const original = await agent.post(entries).send({
    entryType: "deduction", amountCentavos: 900, category: "project_expense",
    description: "Duplicate invoice", occurredOn: "2026-12-15", projectId: 1,
  }).expect(201);
  const path = `${entries}/${original.body.id}/reverse`;
  const responses = await Promise.all([
    agent.post(path).send({ reason: "First request" }),
    agent.post(path).send({ reason: "Second request" }),
  ]);
  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  const { body } = responses.find(({ status }) => status === 201)!;
  expect(body).toMatchObject({
    entryType: "addition", amountCentavos: 900, reversesEntryId: original.body.id,
    balanceBeforeCentavos: original.body.balanceAfterCentavos,
    balanceAfterCentavos: original.body.balanceBeforeCentavos,
  });
  const refreshed = await agent.get(`${entries}/${original.body.id}`).expect(200);
  expect(refreshed.body.reversedByEntryId).toBe(body.id);
});
