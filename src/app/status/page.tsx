import type { Metadata } from "next";
import Link from "next/link";
import { Activity, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { LEGAL_ENTITY } from "@/config/legal";
import { checkDatabaseHealth } from "@/db";
import { validateRuntimeEnv } from "@/lib/env";
import { checkRedisHealth, readWorkerHeartbeat } from "@/lib/redis";
import { cn } from "@/lib/utils/cn";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "System Status & Service Availability",
  description:
    "Live operational health of Parsory.com web API, PostgreSQL, Redis queue, and sandboxed Playwright scanner worker.",
  alternates: { canonical: "/status" },
};

export default async function StatusPage() {
  const [db, redis, worker] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
    readWorkerHeartbeat(),
  ]);
  const envCheck = validateRuntimeEnv();
  const coreHealthy = db.ok && redis.ok && envCheck.ok;
  const allOperational = coreHealthy && worker.alive;

  const components = [
    {
      name: "Web Application & API",
      detail: "Next.js App Router, SSRF Shield & Stripe Billing",
      ok: envCheck.ok,
      metric: envCheck.ok ? "Healthy" : "Config error",
    },
    {
      name: "PostgreSQL Persistence",
      detail: "Scan reports, accounts, entitlements & audit records",
      ok: db.ok,
      metric: db.ok ? `${db.latencyMs} ms` : "Unreachable",
    },
    {
      name: "Redis Queue & Rate Limiter",
      detail: "BullMQ job dispatch, SSE pub/sub & sliding rate limits",
      ok: redis.ok,
      metric: redis.ok ? `${redis.latencyMs} ms` : "Unreachable",
    },
    {
      name: "Sandboxed Playwright Worker",
      detail: "Headless Chromium dual-fetch & DOM perception engine",
      ok: worker.alive,
      metric: worker.alive ? "Heartbeat active" : "Degraded / restarting",
    },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      <header>
        <p className={EYEBROW_CLASS}>Operations &middot; Live Telemetry</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] text-[#F5F6FA] sm:text-4xl">
            System Status
          </h1>
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium",
              allOperational
                ? "border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]"
                : coreHealthy
                  ? "border-[#FF8A3D]/35 bg-[#FF8A3D]/10 text-[#FFB27A]"
                  : "border-[#F43F5E]/35 bg-[#F43F5E]/10 text-[#FDA4AF]",
            )}
          >
            <Activity aria-hidden="true" className="h-3.5 w-3.5" />
            {allOperational
              ? "All Systems Operational"
              : coreHealthy
                ? "Partial Degradation (Worker)"
                : "Service Disruption"}
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#9BA3B3]">
          Live status checked directly against Parsory&apos;s production services on request.
          Target availability: <strong className="text-[#E6E9F5]">99.0% annual average</strong>{" "}
          (excluding scheduled maintenance &amp; upstream third-party outages).
        </p>
      </header>

      <section aria-label="Service components" className={cn(PANEL_CLASS, "mt-8 overflow-hidden")}>
        <ul className="divide-y divide-white/[0.06]">
          {components.map((item) => (
            <li
              key={item.name}
              className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
            >
              <div className="flex items-start gap-3">
                {item.ok ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]"
                  />
                ) : (
                  <XCircle
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]"
                  />
                )}
                <div>
                  <p className="text-sm font-medium text-[#F5F6FA]">{item.name}</p>
                  <p className="text-xs text-[#7D8597]">{item.detail}</p>
                </div>
              </div>
              <span
                className={cn(
                  "parsory-tabular pl-7 font-mono text-xs sm:pl-0",
                  item.ok ? "text-[#34D399]" : "text-[#FDA4AF]",
                )}
              >
                {item.metric}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className={cn(PANEL_CLASS, "p-5")}>
          <p className="flex items-center gap-2 text-xs font-medium text-[#E6E9F5]">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-[#34D399]" />
            Security &amp; Responsible Disclosure
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
            Security reports are published under RFC 9116 at{" "}
            <a
              href="/.well-known/security.txt"
              className="font-mono text-[#C4BDFF] underline decoration-[#6A5CFF]/40 underline-offset-4 hover:text-[#F5F6FA]"
            >
              /.well-known/security.txt
            </a>
            . All Fix-Pack ZIP downloads ship with SHA-256 checksums (<code className="font-mono">MANIFEST.sha256</code>).
          </p>
        </div>

        <div className={cn(PANEL_CLASS, "p-5")}>
          <p className="text-xs font-medium text-[#E6E9F5]">Incidents, SLA &amp; Support</p>
          <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
            Machine-readable JSON health endpoint:{" "}
            <a
              href="/api/health"
              className="font-mono text-[#C4BDFF] underline decoration-[#6A5CFF]/40 underline-offset-4 hover:text-[#F5F6FA]"
            >
              /api/health
            </a>
            . Report incidents to{" "}
            <a
              href={`mailto:${LEGAL_ENTITY.emailPrimary}`}
              className="text-[#E6E9F5] underline decoration-white/25 underline-offset-4"
            >
              {LEGAL_ENTITY.emailPrimary}
            </a>
            . See{" "}
            <Link
              href="/agb"
              className="text-[#E6E9F5] underline decoration-white/25 underline-offset-4"
            >
              AGB / Terms
            </Link>{" "}
            for full availability &amp; warranty details.
          </p>
        </div>
      </section>
    </div>
  );
}
