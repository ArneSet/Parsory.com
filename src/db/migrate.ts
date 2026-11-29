import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[db:migrate] DATABASE_URL is not set.");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    connectionTimeoutMillis: 10_000,
  });

  try {
    console.log("[db:migrate] Connecting to PostgreSQL...");
    await pool.query("SELECT 1");

    const db = drizzle(pool);
    const migrationsFolder = path.resolve(process.cwd(), "drizzle");

    console.log(`[db:migrate] Applying migrations from ${migrationsFolder}...`);
    await migrate(db, { migrationsFolder });
    console.log("[db:migrate] All Drizzle migrations applied cleanly.");
  } catch (err) {
    console.error("[db:migrate] Migration failed:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

void runMigrations();
