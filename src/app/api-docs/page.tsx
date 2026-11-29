import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, Gauge, KeyRound, Radio, Workflow } from "lucide-react";
import { PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = {
  title: "API Reference",
  description:
    "Programmatic AI-agent readability scanning via POST /api/v1/scan, SSE live streams, and dynamic SVG badges.",
};

const SCAN_REQUEST = `curl -X POST https://parsory.com/api/v1/scan \\
  -H "Authorization: Bearer prs_live_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com",
    "filterMode": "full",
    "isPublic": true
  }'`;

const SCAN_RESPONSE = `{
  "scanId": "3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14",
  "status": "queued",
  "domain": "example.com",
  "resultUrl": "https://parsory.com/api/scan/3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14",
  "streamUrl": "https://parsory.com/api/scan/3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14/stream",
  "reportUrl": "https://parsory.com/scan/3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14"
}`;

const RESULT_REQUEST = `curl https://parsory.com/api/scan/3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14`;

const RESULT_RESPONSE = `{
  "scan": {
    "id": "3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14",
    "status": "completed",
    "normalizedDomain": "example.com",
    "agentReadabilityScore": 41,
    "metadataIntegrityScore": 28,
    "checks": [
      {
        "id": "llms_txt_manifest",
        "label": "Agent Manifest (/llms.txt)",
        "category": "discovery",
        "status": "fail",
        "score": 0,
        "maxScore": 12
      }
    ],
    "generatedLlmsTxt": "# Example Domain\\n\\n> This domain is for use in documentation examples."
  }
}`;

const STREAM_REQUEST = `curl -N https://parsory.com/api/scan/3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14/stream`;

const STREAM_EVENT = `event: stage
data: {"scanId":"3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14","status":"perceive","stage":"perceive","progress":50,"message":"Rendering hydrated DOM in sandboxed Chromium & measuring SSR gap...","timestamp":"2026-11-29T14:02:12.931Z"}`;

const BADGE_MARKDOWN = `[![Parsory Agent-Readiness](https://parsory.com/api/badge/example.com)](https://parsory.com/domain/example.com)`;

const BADGE_HTML = `<a href="https://parsory.com/domain/example.com" target="_blank" rel="noopener noreferrer"><img src="https://parsory.com/api/badge/example.com" alt="Parsory Agent-Readiness Score" /></a>`;

const CI_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail

SCAN_ID=$(curl -sS -X POST https://parsory.com/api/v1/scan \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com"}' | jq -r '.scanId')

for _ in $(seq 1 40); do
  STATUS=$(curl -sS "https://parsory.com/api/scan/$SCAN_ID" | jq -r '.scan.status')
  if [ "$STATUS" = "completed" ] || [ "$STATUS" = "failed" ]; then break; fi
  sleep 3
done

SCORE=$(curl -sS "https://parsory.com/api/scan/$SCAN_ID" | jq -r '.scan.agentReadabilityScore // 0')
echo "Agent Readability: $SCORE/100"
[ "$SCORE" -ge 85 ] || { echo "Below the Agent-Ready tier (85)"; exit 1; }`;

const QUICK_FACTS = [
  { label: "Base URL", value: "https://parsory.com" },
  { label: "Auth", value: "Bearer prs_live_…" },
  { label: "Rate limit", value: "60 scans / hour / key" },
  { label: "Formats", value: "JSON · SSE · SVG" },
] as const;

const SCAN_FIELDS = [
  { name: "url", type: "string", note: "Required. Public http(s) URL, 3–2048 characters." },
  { name: "filterMode", type: '"full" | "dom" | "signals" | "agent"', note: 'Optional. Defaults to "full".' },
  { name: "isPublic", type: "boolean", note: "Optional. Defaults to true; public reports appear on /domain/[domain]." },
] as const;

const SCAN_ERRORS = [
  { code: "400", note: "Invalid payload or URL, or blocked by the SSRF shield (response includes a code)." },
  { code: "401", note: "Missing, invalid or revoked API key." },
  { code: "429", note: "Rate limit exceeded; honour the Retry-After header." },
] as const;

function MethodBadge({ method }: { method: "GET" | "POST" }) {
  return (
    <span
      className={cn(
        "rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tracking-[0.08em]",
        method === "POST"
          ? "border-[#6A5CFF]/45 bg-[#6A5CFF]/15 text-[#A9A1FF]"
          : "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]",
      )}
    >
      {method}
    </span>
  );
}

function EndpointCard({
  id,
  icon,
  method,
  path,
  title,
  children,
}: {
  id: string;
  icon: ReactNode;
  method: "GET" | "POST";
  path: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn(PANEL_CLASS, "scroll-mt-24 p-5 sm:p-7")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]"
        >
          {icon}
        </span>
        <MethodBadge method={method} />
        <code className="min-w-0 break-all font-mono text-sm font-semibold text-[#E6E9F5]">{path}</code>
      </div>
      <h2 id={`${id}-title`} className="mt-3 font-display text-lg font-semibold tracking-[-0.01em] text-[#E6E9F5]">
        {title}
      </h2>
      <div className="mt-3 space-y-4 text-sm leading-relaxed text-[#9BA3B3]">{children}</div>
    </section>
  );
}

export default function ApiDocsPage() {
  return (
    <div className="relative isolate">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] [mask-image:linear-gradient(to_bottom,#000_20%,transparent)]"
      >
        <div className="parsory-atmosphere absolute inset-0 opacity-60" />
        <div className="parsory-mesh-grid absolute inset-0 opacity-50" />
      </div>

      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
        <header>
          <p className={cn(EYEBROW_CLASS, "text-[#C4A1FF]")}>Developer API</p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2.6rem] sm:leading-[1.1]">
            Parsory Programmatic API
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#9BA3B3]">
            Integrate deterministic AI-agent readability audits directly into your CI/CD pipeline, release checks
            or monitoring stack.
          </p>
          <dl className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {QUICK_FACTS.map((fact) => (
              <div key={fact.label} className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#0B0B12]/60 px-3.5 py-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#9BA3B3]">{fact.label}</dt>
                <dd className="mt-1 truncate font-mono text-xs font-semibold text-[#E6E9F5]">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div
          className={cn(
            PANEL_CLASS,
            "flex flex-col gap-4 border-[#6A5CFF]/30 bg-[linear-gradient(120deg,rgba(106,92,255,0.14),rgba(15,15,26,0.85)_55%)] p-5 sm:flex-row sm:items-center sm:justify-between",
          )}
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6A5CFF]/40 bg-[#6A5CFF]/15 text-[#A9A1FF]"
            >
              <KeyRound className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#E6E9F5]">Self-serve API keys</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#9BA3B3]">
                Generate and revoke <code className="font-mono text-[#C9CEDB]">prs_live_…</code> Bearer tokens from
                your dashboard. Keys are shown once and stored hashed.
              </p>
            </div>
          </div>
          <Link href="/dashboard?tab=api-keys" className={cn(PRIMARY_BUTTON, "h-10 shrink-0 px-4 text-xs")}>
            <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
            <span className="relative">Manage API Keys</span>
            <ArrowRight aria-hidden="true" className="relative h-3.5 w-3.5" />
          </Link>
        </div>

        <EndpointCard
          id="queue-scan"
          icon={<Gauge className="h-4 w-4 text-[#A9A1FF]" />}
          method="POST"
          path="/api/v1/scan"
          title="Queue a scan"
        >
          <p>
            Queues an SSRF-hardened deterministic scan for any public HTTP/HTTPS URL and returns immediately with
            links to poll, stream or open the report.
          </p>
          <CodeBlock label="Request · curl" language="shell" code={SCAN_REQUEST} />
          <div className="min-w-0 overflow-x-auto rounded-2xl border border-white/[0.07]">
            <table className="w-full min-w-[30rem] text-left text-xs">
              <caption className="sr-only">Request body fields</caption>
              <thead className="bg-white/[0.02] font-mono text-[10px] uppercase tracking-[0.16em] text-[#9BA3B3]">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Field</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {SCAN_FIELDS.map((field) => (
                  <tr key={field.name}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#C4A1FF]">{field.name}</td>
                    <td className="px-4 py-2.5 font-mono text-[#C9CEDB]">{field.type}</td>
                    <td className="px-4 py-2.5 text-[#9BA3B3]">{field.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <CodeBlock label="Response · 202 Accepted" language="json" code={SCAN_RESPONSE} />
          <ul className="space-y-1.5">
            {SCAN_ERRORS.map((item) => (
              <li key={item.code} className="flex gap-3 text-xs">
                <span className="shrink-0 rounded-md border border-[#F43F5E]/30 bg-[#F43F5E]/10 px-1.5 py-0.5 font-mono font-semibold text-[#FB7185]">
                  {item.code}
                </span>
                <span className="min-w-0 pt-0.5">{item.note}</span>
              </li>
            ))}
          </ul>
        </EndpointCard>

        <EndpointCard
          id="scan-result"
          icon={<Workflow className="h-4 w-4 text-[#34D399]" />}
          method="GET"
          path="/api/scan/{id}"
          title="Fetch the full typed result"
        >
          <p>
            Returns the complete scan: scores, the 10 deterministic checks, DOM structure map, extracted entities,
            machine-readable JSON and the generated <code className="font-mono text-[#C9CEDB]">llms.txt</code>. Public
            scans need no authentication; private ones are visible only to their owner&apos;s session.
          </p>
          <CodeBlock label="Request · curl" language="shell" code={RESULT_REQUEST} />
          <CodeBlock label="Response · 200 (abridged)" language="json" code={RESULT_RESPONSE} />
        </EndpointCard>

        <EndpointCard
          id="scan-stream"
          icon={<Radio className="h-4 w-4 text-[#34D399]" />}
          method="GET"
          path="/api/scan/{id}/stream"
          title="Subscribe to live pipeline events"
        >
          <p>
            Server-Sent Events across{" "}
            <code className="font-mono text-[#C9CEDB]">parse &rarr; perceive &rarr; analyze &rarr; signalize</code>. Each
            stage arrives as a <code className="font-mono text-[#C9CEDB]">stage</code> event; the stream closes after
            the terminal event or 60 seconds, so reconnect or fall back to polling the result endpoint.
          </p>
          <CodeBlock label="Request · curl" language="shell" code={STREAM_REQUEST} />
          <CodeBlock label="Event · text/event-stream" language="plain" code={STREAM_EVENT} />
        </EndpointCard>

        <EndpointCard
          id="badge"
          icon={<Award className="h-4 w-4 text-[#FFB27A]" />}
          method="GET"
          path="/api/badge/{domain}"
          title="Embed a live score badge"
        >
          <p>
            Returns a cacheable SVG badge reflecting the latest completed public score for any domain, cached for
            five minutes.
          </p>
          <div className="relative flex min-h-24 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.07] bg-[#07070C] px-4 py-6">
            <div aria-hidden="true" className="parsory-mesh-grid absolute inset-0 opacity-80" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/badge/example.com"
              alt="Live Parsory badge for example.com"
              height={28}
              className="relative h-7 w-auto max-w-full"
            />
          </div>
          <CodeBlock label="Markdown" language="markdown" code={BADGE_MARKDOWN} />
          <CodeBlock label="HTML" language="html" code={BADGE_HTML} />
        </EndpointCard>

        <section id="ci-recipe" aria-labelledby="ci-recipe-title" className={cn(PANEL_CLASS, "scroll-mt-24 p-5 sm:p-7")}>
          <p className={cn(EYEBROW_CLASS, "text-[#FFB27A]")}>Recipe</p>
          <h2 id="ci-recipe-title" className="mt-2 font-display text-lg font-semibold text-[#E6E9F5]">
            Fail a release when agent readability drops
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#9BA3B3]">
            Queue a scan, poll until it finishes, then gate the pipeline on the Agent-Ready tier. Requires{" "}
            <code className="font-mono text-[#C9CEDB]">curl</code> and <code className="font-mono text-[#C9CEDB]">jq</code>.
          </p>
          <CodeBlock className="mt-4" label="ci/parsory-gate.sh" language="shell" code={CI_SCRIPT} lineNumbers />
        </section>
      </div>
    </div>
  );
}
