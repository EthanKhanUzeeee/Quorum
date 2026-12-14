import { readFile } from "node:fs/promises";
import type { Database } from "./index.js";

export async function applySchema(db: Database, { seed = false } = {}): Promise<void> {
  const directory = new URL("../../../sql/", import.meta.url);
  const schema = await readFile(new URL("schema.sql", directory), "utf8");
  const scripts = [schema];
  if (seed) scripts.push(await readFile(new URL("seed.sql", directory), "utf8"));
  await db.applySql(scripts);
}
