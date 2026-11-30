import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type GlobalDb = typeof globalThis & {
  __parsoryPool?: Pool;
  __parsoryDb?: NodePgDatabase<typeof schema>;
};

const globalDb = globalThis as GlobalDb;

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is required");
  }
  return url;
}

export function getPool(): Pool {
  if (!globalDb.__parsoryPool) {
    globalDb.__parsoryPool = new Pool({
      connectionString: getDatabaseUrl(),
      max: Number(process.env.PG_POOL_MAX ?? 12),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalDb.__parsoryPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalDb.__parsoryDb) {
    globalDb.__parsoryDb = drizzle(getPool(), { schema });
  }
  return globalDb.__parsoryDb;
}

export async function checkDatabaseHealth(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    await getPool().query("SELECT 1");
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Unknown database error",
    };
  }
}

export async function closeDb(): Promise<void> {
  if (globalDb.__parsoryPool) {
    await globalDb.__parsoryPool.end();
    globalDb.__parsoryPool = undefined;
    globalDb.__parsoryDb = undefined;
  }
}

export { schema };
