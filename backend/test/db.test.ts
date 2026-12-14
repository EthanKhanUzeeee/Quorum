import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./helpers/index.js";

describe("PGlite database", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;

  beforeAll(async () => {
    db = await createTestDb({ seed: true });
  });

  afterAll(async () => {
    await db?.close();
  });

  it("applies the schema and sample opening balance", async () => {
    const { rows } = await db.query<{ balance_centavos: string }>(
      "SELECT balance_centavos::text FROM ledger_state WHERE id = $1",
      [1],
    );
    expect(rows).toEqual([{ balance_centavos: "500000" }]);
  });

  it("rolls back when the transaction callback throws", async () => {
    const label = "Rollback test term";
    await expect(
      db.tx(async (tx) => {
        await tx.query("INSERT INTO terms (label) VALUES ($1)", [label]);
        throw new Error("abort transaction");
      }),
    ).rejects.toThrow("abort transaction");
    const { rows } = await db.query("SELECT id FROM terms WHERE label = $1", [label]);
    expect(rows).toEqual([]);
  });
});
