import { createApp } from "../../src/app.js";
import type { AppDeps } from "../../src/app.js";
import { createDb } from "../../src/db/index.js";
import type { Database } from "../../src/db/index.js";
import { applySchema } from "../../src/db/setup.js";

export async function createTestDb({ seed = false } = {}) {
  const db = await createDb({
    DATABASE_URL: undefined,
    PGLITE_DIR: "memory://",
  });
  try {
    await applySchema(db, { seed });
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

type TestAppOverrides = Partial<Omit<AppDeps, "db">> & {
  db?: Database;
  seed?: boolean;
};

export async function createTestApp({
  db: existingDb,
  seed,
  frontendOrigin = "http://localhost:5174",
  ...overrides
}: TestAppOverrides = {}) {
  const db = existingDb ?? (await createTestDb({ seed }));
  return { app: createApp({ db, frontendOrigin, ...overrides }), db };
}
