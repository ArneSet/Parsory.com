import Redis, { type RedisOptions } from "ioredis";
import { env } from "@/lib/env";
import type { ScanStreamEvent } from "@/types/scan";

type GlobalRedis = typeof globalThis & {
  __parsoryRedis?: Redis;
};

const globalRedis = globalThis as GlobalRedis;

export function getRedisOptions(overrides?: Partial<RedisOptions>): RedisOptions {
  if (env.redisUrl) {
    const parsed = new URL(env.redisUrl);
    return {
      host: parsed.hostname || "127.0.0.1",
      port: parsed.port ? Number(parsed.port) : 6379,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
      ...overrides,
    };
  }

  return {
    host: env.redisHost,
    port: env.redisPort,
    password: env.redisPassword || undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false,
    ...overrides,
  };
}

export function getRedis(): Redis {
  if (!globalRedis.__parsoryRedis) {
    const client = new Redis(getRedisOptions());
    client.on("error", (err) => {
      if (env.nodeEnv !== "test") {
        console.error("[redis] Connection error:", err.message);
      }
    });
    globalRedis.__parsoryRedis = client;
  }
  return globalRedis.__parsoryRedis;
}

export function createRedisSubscriber(): Redis {
  return new Redis(getRedisOptions());
}

export async function checkRedisHealth(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    const pong = await getRedis().ping();
    return { ok: pong === "PONG", latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Unknown Redis error",
    };
  }
}

export const WORKER_HEARTBEAT_KEY = "parsory:worker:heartbeat";

export async function writeWorkerHeartbeat(workerId: string): Promise<void> {
  const payload = JSON.stringify({
    workerId,
    pid: process.pid,
    updatedAt: new Date().toISOString(),
  });
  await getRedis().set(WORKER_HEARTBEAT_KEY, payload, "EX", 45);
}

export async function readWorkerHeartbeat(): Promise<{
  alive: boolean;
  workerId?: string;
  updatedAt?: string;
}> {
  try {
    const raw = await getRedis().get(WORKER_HEARTBEAT_KEY);
    if (!raw) return { alive: false };
    const parsed = JSON.parse(raw) as { workerId?: string; updatedAt?: string };
    return { alive: true, ...parsed };
  } catch {
    return { alive: false };
  }
}

export function scanEventChannel(scanId: string): string {
  return `parsory:scan:events:${scanId}`;
}

export async function publishScanEvent(event: ScanStreamEvent): Promise<void> {
  try {
    await getRedis().publish(
      scanEventChannel(event.scanId),
      JSON.stringify(event),
    );
  } catch (err) {
    console.error("[redis] Failed to publish scan event:", err);
  }
}

export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const redis = getRedis();
  const fullKey = `parsory:rl:${params.key}`;
  const count = await redis.incr(fullKey);
  let ttl = await redis.ttl(fullKey);
  if (count === 1 || ttl < 0) {
    await redis.expire(fullKey, params.windowSeconds);
    ttl = params.windowSeconds;
  }
  const remaining = Math.max(0, params.limit - count);
  return {
    allowed: count <= params.limit,
    remaining,
    retryAfterSeconds: ttl > 0 ? ttl : params.windowSeconds,
  };
}

export async function getCachedScanId(cacheKey: string): Promise<string | null> {
  try {
    return await getRedis().get(`parsory:scancache:${cacheKey}`);
  } catch {
    return null;
  }
}

export async function setCachedScanId(
  cacheKey: string,
  scanId: string,
  ttlSeconds = env.scanCacheTtlSeconds,
): Promise<void> {
  try {
    await getRedis().set(`parsory:scancache:${cacheKey}`, scanId, "EX", ttlSeconds);
  } catch {
    // Non-fatal cache write failure
  }
}
