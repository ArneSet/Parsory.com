export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  appEnv: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
  appOrigin:
    process.env.APP_ORIGIN ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://127.0.0.1:3010",
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "",
  redisHost: process.env.REDIS_HOST ?? "127.0.0.1",
  redisPort: Number(process.env.REDIS_PORT ?? 6389),
  redisPassword: process.env.REDIS_PASSWORD ?? "",
  sessionSecret:
    process.env.SESSION_SECRET ??
    "local-dev-session-secret-change-in-staging-and-prod",
  cookieSecure:
    process.env.COOKIE_SECURE === "true" ||
    (process.env.COOKIE_SECURE !== "false" &&
      process.env.NODE_ENV === "production"),
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  fromEmail: process.env.PARSORY_FROM_EMAIL ?? "Parsory <noreply@parsory.com>",
  scanWorkerConcurrency: Number(process.env.SCAN_WORKER_CONCURRENCY ?? 2),
  scanTimeoutMs: Number(process.env.SCAN_TIMEOUT_MS ?? 15_000),
  scanCacheTtlSeconds: Number(process.env.SCAN_CACHE_TTL_SECONDS ?? 86_400),
  scanIpRateLimitMax: Number(process.env.SCAN_IP_RATE_LIMIT_MAX ?? 15),
  scanIpRateLimitWindowSec: Number(
    process.env.SCAN_IP_RATE_LIMIT_WINDOW_SEC ?? 600,
  ),
} as const;
