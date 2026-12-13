import { z } from "zod";

function parseNumberEnv(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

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
  redisPort: parseNumberEnv(process.env.REDIS_PORT, 6389),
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
  /**
   * Founder triage alerts. A subaddress of the service@ inbox: Purelymail
   * delivers it to service@, and a Resend suppression on the bare address
   * (left over from the old IONOS MX) cannot block it.
   */
  get supportInboxEmail(): string {
    const configured = (process.env.PARSORY_SUPPORT_INBOX_EMAIL ?? "").trim();
    return configured.length > 0 ? configured : "service+alerts@parsory.com";
  },
  get supportFromEmail(): string {
    const configured = (process.env.PARSORY_SUPPORT_FROM_EMAIL ?? "").trim();
    return configured.length > 0
      ? configured
      : (process.env.PARSORY_FROM_EMAIL ?? "Parsory <noreply@parsory.com>").trim();
  },
  get supportReplyToEmail(): string {
    return (
      process.env.PARSORY_SUPPORT_REPLY_TO ?? "service@parsory.com"
    ).trim();
  },
  scanWorkerConcurrency: parseNumberEnv(process.env.SCAN_WORKER_CONCURRENCY, 2),
  scanTimeoutMs: parseNumberEnv(process.env.SCAN_TIMEOUT_MS, 15_000),
  scanCacheTtlSeconds: parseNumberEnv(process.env.SCAN_CACHE_TTL_SECONDS, 86_400),
  scanIpRateLimitMax: parseNumberEnv(process.env.SCAN_IP_RATE_LIMIT_MAX, 15),
  scanIpRateLimitWindowSec: parseNumberEnv(
    process.env.SCAN_IP_RATE_LIMIT_WINDOW_SEC,
    600,
  ),
  scanAuthRateLimitMax: parseNumberEnv(process.env.SCAN_AUTH_RATE_LIMIT_MAX, 40),
  scanProRateLimitMax: parseNumberEnv(process.env.SCAN_PRO_RATE_LIMIT_MAX, 180),
  // Stripe Direct (dynamic getters keep runtime env updates testable & safe)
  get stripeSecretKey(): string {
    return (process.env.STRIPE_SECRET_KEY ?? "").trim();
  },
  get stripePublishableKey(): string {
    return (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").trim();
  },
  get stripeWebhookSecret(): string {
    return (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim();
  },
  get stripePriceAuditPass(): string {
    return (process.env.STRIPE_PRICE_AUDIT_PASS ?? "").trim();
  },
  get stripePriceProMonthly(): string {
    return (process.env.STRIPE_PRICE_PRO_MONTHLY ?? "").trim();
  },
  get vatId(): string | null {
    const raw = (
      process.env.NEXT_PUBLIC_VAT_ID ??
      process.env.PUBLIC_VAT_ID ??
      ""
    ).trim();
    return raw.length > 0 ? raw : null;
  },
  get accessGateEnabled(): boolean {
    return (process.env.ACCESS_GATE_ENABLED ?? "").trim().toLowerCase() === "true";
  },
  get accessGateCodes(): string[] {
    return (process.env.ACCESS_GATE_CODES ?? "")
      .split(/[,;\n\r]+/)
      .map((item) => item.trim())
      .filter((item) => item.length >= 6);
  },
  get accessGateAllowedEmails(): string[] {
    return (process.env.ACCESS_GATE_ALLOWED_EMAILS ?? "")
      .split(/[,;\n\r]+/)
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.includes("@"));
  },
} as const;

const productionEnvSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL URL"),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters in production")
    .refine(
      (v) => !v.includes("local-dev") && !v.includes("change-in-staging"),
      "SESSION_SECRET must not use a development default in production",
    ),
  APP_ORIGIN: z
    .string()
    .url("APP_ORIGIN must be a valid http(s) URL")
    .optional(),
  STRIPE_SECRET_KEY: z
    .string()
    .refine(
      (v) => !v || v.startsWith("sk_test_") || v.startsWith("sk_live_"),
      "STRIPE_SECRET_KEY must start with sk_test_ or sk_live_",
    )
    .optional(),
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .refine(
      (v) => !v || v.startsWith("whsec_"),
      "STRIPE_WEBHOOK_SECRET must start with whsec_",
    )
    .optional(),
});

export interface EnvValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates critical runtime environment configuration.
 * Safe to invoke in health checks, startup hooks, and CI tests.
 */
export function validateRuntimeEnv(
  source: Record<string, string | undefined> = process.env,
): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const isProd =
    source.APP_ENV === "production" ||
    source.APP_ENV === "staging" ||
    (source.NODE_ENV === "production" && source.APP_ENV !== "development");

  if (isProd) {
    const parsed = productionEnvSchema.safeParse(source);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${issue.path.join(".") || "env"}: ${issue.message}`);
      }
    }

    if (!source.REDIS_URL && !source.REDIS_HOST) {
      errors.push("REDIS_URL or REDIS_HOST must be configured");
    }

    if (!source.RESEND_API_KEY) {
      warnings.push("RESEND_API_KEY is unset; OTP & cancellation emails will fail.");
    }

    const accessGateOn =
      (source.ACCESS_GATE_ENABLED ?? "").trim().toLowerCase() === "true";
    const configuredGateCodes = (source.ACCESS_GATE_CODES ?? "")
      .split(/[,;\n\r]+/)
      .map((item) => item.trim())
      .filter((item) => item.length >= 6);
    const configuredGateEmails = (source.ACCESS_GATE_ALLOWED_EMAILS ?? "")
      .split(/[,;\n\r]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(
        (item) =>
          /^\*@[a-z0-9.-]+\.[a-z]{2,}$/.test(item) ||
          /^[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(item),
      );

    if (
      accessGateOn &&
      configuredGateCodes.length === 0 &&
      configuredGateEmails.length === 0
    ) {
      errors.push(
        "ACCESS_GATE_ENABLED=true requires at least one entry in ACCESS_GATE_ALLOWED_EMAILS or ACCESS_GATE_CODES",
      );
    }

    if (!source.STRIPE_SECRET_KEY) {
      warnings.push("STRIPE_SECRET_KEY is unset; paid checkout is unavailable.");
    } else if (
      source.APP_ENV === "production" &&
      source.STRIPE_SECRET_KEY.startsWith("sk_test_")
    ) {
      const allowPrivateTestMode =
        accessGateOn &&
        (source.STRIPE_ALLOW_TEST_IN_PRIVATE_PROD ?? "")
          .trim()
          .toLowerCase() === "true";

      if (allowPrivateTestMode) {
        warnings.push(
          "STRIPE_SECRET_KEY uses Stripe Test Mode (sk_test_) inside private-gated production preview. Switch to sk_live_ before disabling ACCESS_GATE_ENABLED.",
        );
      } else {
        errors.push(
          "STRIPE_SECRET_KEY uses a test key (sk_test_) in production APP_ENV",
        );
      }
    }

    if (source.STRIPE_SECRET_KEY && !source.STRIPE_WEBHOOK_SECRET) {
      // Without the webhook secret every Stripe event is rejected: customers pay
      // and receive nothing. Production must fail loudly (health 503, deploy
      // rollback); staging only warns so preview environments stay usable.
      if (source.APP_ENV === "production") {
        errors.push(
          "STRIPE_WEBHOOK_SECRET is unset while STRIPE_SECRET_KEY is configured; paid purchases would never be fulfilled",
        );
      } else {
        warnings.push(
          "STRIPE_WEBHOOK_SECRET is unset; Stripe webhooks will be rejected.",
        );
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}
