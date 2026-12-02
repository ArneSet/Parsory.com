import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/db";
import { validateRuntimeEnv } from "@/lib/env";
import { checkRedisHealth, readWorkerHeartbeat } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function GET() {
  const [db, redis, worker] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
    readWorkerHeartbeat(),
  ]);

  const envCheck = validateRuntimeEnv();
  const healthy = db.ok && redis.ok && envCheck.ok;

  if (!db.ok && db.error) {
    console.error("[api/health] Postgres check failed:", db.error);
  }
  if (!redis.ok && redis.error) {
    console.error("[api/health] Redis check failed:", redis.error);
  }
  if (!envCheck.ok) {
    console.error("[api/health] Runtime env check failed:", envCheck.errors);
  }

  return NextResponse.json(
    {
      status: healthy ? (worker.alive ? "ok" : "degraded") : "unhealthy",
      service: "parsory-web",
      timestamp: new Date().toISOString(),
      checks: {
        postgres: { ok: db.ok, latencyMs: db.latencyMs },
        redis: { ok: redis.ok, latencyMs: redis.latencyMs },
        env: { ok: envCheck.ok },
        worker: {
          ok: worker.alive,
          workerId: worker.workerId ?? null,
          lastHeartbeatAt: worker.updatedAt ?? null,
        },
      },
    },
    { status: healthy ? 200 : 503 },
  );
}
