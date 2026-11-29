import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[migrate] DATABASE_URL is not set.");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    connectionTimeoutMillis: 15_000,
  });

  try {
    console.log("[migrate] Waiting for PostgreSQL connection...");
    let connected = false;
    for (let attempt = 1; attempt <= 15; attempt++) {
      try {
        await pool.query("SELECT 1");
        connected = true;
        break;
      } catch (err) {
        console.log(
          `[migrate] Postgres not ready (attempt ${attempt}/15): ${err instanceof Error ? err.message : String(err)}`,
        );
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    if (!connected) {
      throw new Error("PostgreSQL did not become reachable in time.");
    }

    const db = drizzle(pool);
    const migrationsFolder = path.resolve(process.cwd(), "drizzle");
    console.log(`[migrate] Running Drizzle migrations from ${migrationsFolder}...`);
    await migrate(db, { migrationsFolder });
    console.log("[migrate] Drizzle migrations completed cleanly.");
  } catch (err) {
    console.error("[migrate] Migration failed:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

void main();
