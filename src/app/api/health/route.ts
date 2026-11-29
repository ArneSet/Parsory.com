import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/db";
import { checkRedisHealth, readWorkerHeartbeat } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function GET() {
  const [db, redis, worker] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
    readWorkerHeartbeat(),
  ]);

  const healthy = db.ok && redis.ok;

  return NextResponse.json(
    {
      status: healthy ? (worker.alive ? "ok" : "degraded") : "unhealthy",
      service: "parsory-web",
      timestamp: new Date().toISOString(),
      checks: {
        postgres: db,
        redis,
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
