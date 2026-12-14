import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import type { PoolClient } from "pg";
import type { Config } from "../config.js";

export interface Db {
  query<T>(sql: string, params?: readonly unknown[]): Promise<{ rows: T[] }>;
  tx<T>(fn: (q: Db) => Promise<T>): Promise<T>;
}

export interface Database extends Db {
  close(): Promise<void>;
  applySql(scripts: readonly string[]): Promise<void>;
}

function transactionScope(query: Db["query"]): Db {
  // A transaction scope shares one connection. Run sibling savepoints in order.
  let pending: Promise<unknown> = Promise.resolve();
  return {
    query,
    tx<T>(fn: (q: Db) => Promise<T>) {
      const work = pending.then(async () => {
        await query("SAVEPOINT orgtrack_nested");
        try {
          return await fn(transactionScope(query));
        } catch (error) {
          await query("ROLLBACK TO SAVEPOINT orgtrack_nested");
          throw error;
        } finally {
          await query("RELEASE SAVEPOINT orgtrack_nested");
        }
      });
      pending = work.catch(() => undefined);
      return work;
    },
  };
}

function postgres(connectionString: string): Database {
  const pool = new pg.Pool({ connectionString });
  pool.on("error", (error) => console.error("Idle PostgreSQL connection failed", error.message));

  async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await pool.connect();
    let discard = false;
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  return {
    async query<T>(sql: string, params?: readonly unknown[]) {
      const { rows } = await pool.query(sql, params && [...params]);
      return { rows: rows as T[] };
    },
    tx: (fn) =>
      withTransaction((client) =>
        fn(
          transactionScope(async <T>(sql: string, params?: readonly unknown[]) => {
            const { rows } = await client.query(sql, params && [...params]);
            return { rows: rows as T[] };
          }),
        ),
      ),
    async applySql(scripts) {
      await withTransaction(async (client) => {
        for (const script of scripts) await client.query(script);
      });
    },
    close: () => pool.end(),
  };
}

async function pglite(directory: string): Promise<Database> {
  if (directory !== "memory://") await mkdir(dirname(directory), { recursive: true });
  const client = await PGlite.create(directory);
  return {
    query: (sql, params) => client.query(sql, params && [...params]),
    tx: (fn) =>
      client.transaction((tx) =>
        fn(transactionScope((sql, params) => tx.query(sql, params && [...params]))),
      ),
    async applySql(scripts) {
      await client.transaction(async (tx) => {
        for (const script of scripts) await tx.exec(script);
      });
    },
    close: () => client.close(),
  };
}

export async function createDb(config: Pick<Config, "DATABASE_URL" | "PGLITE_DIR">): Promise<Database> {
  return config.DATABASE_URL ? postgres(config.DATABASE_URL) : pglite(config.PGLITE_DIR);
}
