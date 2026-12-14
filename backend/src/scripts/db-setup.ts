import { loadConfig } from "../config.js";
import { createDb } from "../db/index.js";
import { applySchema } from "../db/setup.js";

async function setup(args: string[]): Promise<void> {
  if (args.length > 1 || (args.length === 1 && args[0] !== "--no-seed")) {
    throw new Error("Usage: pnpm db:setup [--no-seed]");
  }

  const config = loadConfig();
  const seed = !args.includes("--no-seed");
  if (config.NODE_ENV === "production" && seed) {
    throw new Error("Production database setup requires --no-seed");
  }

  const db = await createDb(config);
  try {
    await applySchema(db, { seed });
    console.log(seed ? "Database schema and sample data applied" : "Database schema applied");
  } finally {
    await db.close();
  }
}

try {
  await setup(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Database setup failed");
  process.exitCode = 1;
}
