import type { ReactNode } from "react";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { CodeSwitcher } from "@/components/docs/CodeSwitcher";
import { DocsToc, type TocItem } from "@/components/docs/DocsToc";
import { REMOTE_MCP_CONFIG_FILES, remoteMcpConfigs } from "@/components/docs/remote-mcp-config";
import { FIX_PACK_FILES } from "@/components/results/fix-pack";
import { SHOWCASE_SURFACE_DOMAIN, SURFACE_TOOLS } from "@/components/results/headless-bridge-model";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { renderParsoryBadgeSvg } from "@/lib/scanner/badge";
import { cn } from "@/lib/utils/cn";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export const metadata: Metadata = {
  title: "API Reference",
  description:
    "Queue agent-readability scans with POST /api/v1/scan, stream pipeline events, download the 10-file Headless Kit, call hosted MCP surfaces and connect the Pro Remote MCP server.",
};

// Examples use the deployment's runtime origin (the image is built without it).
export const dynamic = "force-dynamic";

const SCAN_ID = "3f6c2a9e-8d41-4b7a-9c1e-5a2f0d7b6e14";

const TOC: readonly TocItem[] = [
  { id: "overview", label: "Overview" },
  { id: "authentication", label: "Authentication" },
  { id: "create-scan", label: "POST /api/v1/scan", code: true },
  { id: "get-scan", label: "GET /api/scan/{id}", code: true },
  { id: "stream", label: "GET /api/scan/{id}/stream", code: true },
  { id: "fix-pack", label: "GET /api/scan/{id}/fix-pack", code: true },
  { id: "hosted-surfaces", label: "Hosted surfaces" },
  { id: "remote-mcp", label: "Remote MCP" },
  { id: "badges", label: "SVG badges" },
  { id: "ci-gate", label: "CI/CD gate" },
  { id: "errors", label: "Rate limits & errors" },
];

const SCAN_FIELDS = [
  { name: "url", type: "string", note: "Required. Public http(s) URL, 3–2048 characters." },
  { name: "filterMode", type: '"full" | "dom" | "signals" | "agent"', note: 'Optional, default "full". Sets the report\'s opening lens.' },
  { name: "isPublic", type: "boolean", note: "Optional, default true. Public reports appear on /domain/{domain}." },
] as const;

const FIX_PACK_NOTES: Record<(typeof FIX_PACK_FILES)[number], string> = {
  "llms.txt": "Root Markdown agent manifest generated from the scanned page",
  "llms-full.txt": "Full structured Markdown reference including outline, entities & routes",
  "well-known-mcp-server-card.json": "SEP-1649 /.well-known/mcp/server-card.json discovery manifest",
  "well-known-api-catalog.json": "RFC 9727 /.well-known/api-catalog linkset+json document",
  "mcp-server-starter.ts": "Host-agnostic TypeScript starter exposing read-only MCP tools",
  "markdown-middleware.ts": "Stack-aware Accept: text/markdown + RFC 8288 Link header middleware",
  "schema-org.jsonld": "Sanitized Organization / WebSite / WebPage / Offer JSON-LD for <head>",
  "robots-ai-patch.txt": "Explicit AI crawler Allow rules + Content-Signal policy",
  "AI_IDE_FIX_PROMPT.md": "Stack-specific architect prompt walking Cursor / Claude Code through every fix",
  "MANIFEST.sha256": "Cryptographic SHA-256 checksums for every file in the archive",
};

const SURFACE_ARTIFACTS = [
  { path: "/api/surface/{domain}/mcp", type: "GET: JSON metadata · POST: JSON-RPC 2.0", note: "Streamable HTTP MCP endpoint with 4 read-only tools" },
  { path: "/api/surface/{domain}/llms.txt", type: "text/markdown", note: "Agent index compiled from the latest public scan" },
  { path: "/api/surface/{domain}/llms-full.txt", type: "text/markdown", note: "Full structured reference: outline, entities and routes" },
  { path: "/api/surface/{domain}/server-card.json", type: "application/json", note: "MCP Server Card pointing agents at the hosted endpoint" },
  { path: "/api/surface/{domain}/api-catalog", type: "application/linkset+json", note: "RFC 9727 API Catalog linking card, docs and endpoint" },
] as const;

const REMOTE_MCP_TOOLS = [
  {
    name: "parsory_audit_url",
    args: "url, waitForCompletion?, forceFresh?",
    note: "Queues a dual-fetch scan of any public URL and waits up to 12 s for the result.",
  },
  {
    name: "parsory_get_report",
    args: "scanId | domain",
    note: "Full unlocked report: pillars, open protocols, SSR retention, checks, entities and the Generative-UI preview.",
  },
  {
    name: "parsory_generate_headless_kit",
    args: "scanId",
    note: "All 10 Headless Kit files with contents, purposes and byte sizes.",
  },
] as const;

const ERRORS = [
  { code: "400", meaning: "Invalid payload or URL, or a target blocked by the SSRF shield (with a machine-readable code)." },
  { code: "401", meaning: "Missing, invalid or revoked API key; for the Headless Kit, no signed-in session." },
  { code: "402", meaning: "Plan entitlement required (Headless Kit Pass unlock or Pro Continuous subscription)." },
  { code: "404", meaning: "Unknown scan id, or a private scan that belongs to someone else." },
  { code: "409", meaning: "Headless Kit requested before the scan completed." },
  { code: "429", meaning: "Rate limit exceeded. Wait for the Retry-After header (seconds)." },
  { code: "500", meaning: "Unexpected server error. Safe to retry with backoff." },
] as const;

function DocSection({ id, eyebrow, title, children }: { id: string; eyebrow?: ReactNode; title: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-white/[0.06] pt-10">
      {eyebrow && <div className="mb-2">{eyebrow}</div>}
      <h2 id={`${id}-title`} className="text-xl font-semibold tracking-[-0.015em] text-[#F5F6FA]">
        {title}
      </h2>
      <div className="mt-4 space-y-5 text-sm leading-relaxed text-[#9BA3B3]">{children}</div>
    </section>
  );
}

function Endpoint({ method, path }: { method: "GET" | "POST"; path: string }) {
  return (
    <p className="flex flex-wrap items-center gap-2 font-mono text-xs">
      <span
        className={cn(
          "rounded border px-1.5 py-0.5 font-semibold tracking-[0.06em]",
          method === "POST" ? "border-[#6A5CFF]/40 text-[#A9A1FF]" : "border-white/[0.14] text-[#C9CEDB]",
        )}
      >
        {method}
      </span>
      <span className="break-all text-[#E6E9F5]">{path}</span>
    </p>
  );
}

function InlineCode({ children }: { children: ReactNode }) {
  return <code className="rounded border border-white/[0.08] px-1 py-px font-mono text-[12px] text-[#E6E9F5]">{children}</code>;
}

function FieldTable({ caption, rows }: { caption: string; rows: ReadonlyArray<{ name: string; type: string; note: string }> }) {
  return (
    <div className="min-w-0 overflow-x-auto rounded-xl border border-white/[0.07]">
      <table className="w-full min-w-[32rem] text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-white/[0.07] text-xs text-[#8A93A5]">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Field</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Notes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.map((row) => (
            <tr key={row.name}>
              <td className="px-4 py-2.5 align-top font-mono font-semibold text-[#E6E9F5]">{row.name}</td>
              <td className="px-4 py-2.5 align-top font-mono text-[#A9A1FF]">{row.type}</td>
              <td className="px-4 py-2.5 align-top text-[#9BA3B3]">{row.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ApiDocsPage() {
  const base = getPublicAppOrigin();

  // `code`: the value is literal (URL / header) and renders in mono.
  const quickFacts = [
    { label: "Base URL", value: base, code: true },
    { label: "Auth", value: "Authorization: Bearer prs_live_…", code: true },
    { label: "Rate limit", value: "60 scans per hour per key", code: false },
    { label: "Remote MCP", value: `${base}/api/mcp`, code: true },
    { label: "Formats", value: "JSON, JSON-RPC 2.0, Server-Sent Events, SVG and ZIP", code: false },
  ];

  const createScan = [
    {
      id: "curl",
      label: "cURL",
      language: "shell" as const,
      code: `curl -X POST ${base}/api/v1/scan \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com", "filterMode": "full", "isPublic": true}'`,
    },
    {
      id: "ts",
      label: "TypeScript",
      language: "typescript" as const,
      code: `const res = await fetch("${base}/api/v1/scan", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.PARSORY_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ url: "https://example.com", filterMode: "full" }),
});
if (!res.ok) throw new Error(\`Parsory \${res.status}\`);
const { scanId, reportUrl } = await res.json();`,
    },
  ];

  const scanResponse = `{
  "scanId": "${SCAN_ID}",
  "status": "queued",
  "domain": "example.com",
  "resultUrl": "${base}/api/scan/${SCAN_ID}",
  "streamUrl": "${base}/api/scan/${SCAN_ID}/stream",
  "reportUrl": "${base}/scan/${SCAN_ID}"
}`;

  const getScan = [
    { id: "curl", label: "cURL", language: "shell" as const, code: `curl ${base}/api/scan/${SCAN_ID}` },
    {
      id: "ts",
      label: "TypeScript",
      language: "typescript" as const,
      code: `const res = await fetch(\`${base}/api/scan/\${scanId}\`);
const { scan } = await res.json();
console.log(scan.status, scan.agentReadabilityScore);`,
    },
  ];

  const resultResponse = `{
  "scan": {
    "id": "${SCAN_ID}",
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

  const stream = [
    { id: "curl", label: "cURL", language: "shell" as const, code: `curl -N ${base}/api/scan/${SCAN_ID}/stream` },
    {
      id: "ts",
      label: "TypeScript",
      language: "typescript" as const,
      code: `const events = new EventSource(\`${base}/api/scan/\${scanId}/stream\`);
events.addEventListener("stage", (event) => {
  const { status, progress, message } = JSON.parse(event.data);
  console.log(\`\${status} \${progress}%\`, message);
  if (status === "completed" || status === "failed") events.close();
});`,
    },
  ];

  const streamEvent = `event: stage
data: {"scanId":"${SCAN_ID}","status":"perceive","stage":"perceive","progress":50,"message":"Rendering hydrated DOM in sandboxed Chromium","timestamp":"2026-11-29T14:02:12.931Z"}`;

  const fixPack = [
    {
      id: "ts",
      label: "TypeScript",
      language: "typescript" as const,
      code: `// In the browser, after the 6-digit email sign-in (session cookie)
const res = await fetch(\`/api/scan/\${scanId}/fix-pack\`, { credentials: "same-origin" });
if (res.status === 401) throw new Error("Sign in to download the Headless Kit");
if (res.status === 402) throw new Error("Unlock with a Headless Kit Pass or Pro Continuous");
const zip = await res.blob(); // application/zip, ${FIX_PACK_FILES.length} files`,
    },
    {
      id: "curl",
      label: "cURL",
      language: "shell" as const,
      code: `curl -fL -o parsory-headless-kit.zip \\
  --cookie "parsory_session=$PARSORY_SESSION" \\
  ${base}/api/scan/${SCAN_ID}/fix-pack`,
    },
  ];

  const surfaceRequest = `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_overview","arguments":{}}}`;
  const surfaceCall = [
    {
      id: "curl",
      label: "cURL",
      language: "shell" as const,
      code: `curl -s -X POST ${base}/api/surface/${SHOWCASE_SURFACE_DOMAIN}/mcp \\
  -H "Content-Type: application/json" \\
  -d '${surfaceRequest}'`,
    },
    {
      id: "ts",
      label: "TypeScript",
      language: "typescript" as const,
      code: `const res = await fetch("${base}/api/surface/${SHOWCASE_SURFACE_DOMAIN}/mcp", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "search_content", arguments: { query: "pricing" } },
  }),
});
const { result } = await res.json();
const payload = JSON.parse(result.content[0].text);`,
    },
  ];

  const surfaceResponse = `{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\\"compiledBy\\": \\"parsory\\", \\"mode\\": \\"read-only-compiled-surface\\", \\"domain\\": \\"${SHOWCASE_SURFACE_DOMAIN}\\", …}"
      }
    ]
  }
}`;

  const surfaceBase = `${base}/api/surface/example.com`;
  const vercelRewrites = `{
  "rewrites": [
    { "source": "/llms.txt", "destination": "${surfaceBase}/llms.txt" },
    { "source": "/llms-full.txt", "destination": "${surfaceBase}/llms-full.txt" },
    { "source": "/.well-known/mcp/server-card.json", "destination": "${surfaceBase}/server-card.json" },
    { "source": "/.well-known/api-catalog", "destination": "${surfaceBase}/api-catalog" }
  ]
}`;
  const nginxRewrites = `location = /llms.txt { proxy_pass ${surfaceBase}/llms.txt; proxy_ssl_server_name on; }
location = /llms-full.txt { proxy_pass ${surfaceBase}/llms-full.txt; proxy_ssl_server_name on; }
location = /.well-known/mcp/server-card.json { proxy_pass ${surfaceBase}/server-card.json; proxy_ssl_server_name on; }
location = /.well-known/api-catalog { proxy_pass ${surfaceBase}/api-catalog; proxy_ssl_server_name on; }`;

  const remoteMcpEndpoint = `${base}/api/mcp`;
  const remoteMcpList = `curl -s -X POST ${remoteMcpEndpoint} \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  const badgeMarkdown = `[![Parsory Agent-Readiness](${base}/api/badge/example.com)](${base}/domain/example.com)`;
  const badgeHtml = `<a href="${base}/domain/example.com" target="_blank" rel="noopener noreferrer"><img src="${base}/api/badge/example.com" alt="Parsory Agent-Readiness Score" /></a>`;
  // Illustrative badge from the real renderer: never a live, failing domain.
  const badgePreview = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderParsoryBadgeSvg({ domain: "example.app", score: 94 }))}`;

  const ciScript = `#!/usr/bin/env bash
set -euo pipefail

SCAN_ID=$(curl -sS -X POST ${base}/api/v1/scan \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com"}' | jq -r '.scanId')

for _ in $(seq 1 40); do
  STATUS=$(curl -sS "${base}/api/scan/$SCAN_ID" | jq -r '.scan.status')
  if [ "$STATUS" = "completed" ] || [ "$STATUS" = "failed" ]; then break; fi
  sleep 3
done

SCORE=$(curl -sS "${base}/api/scan/$SCAN_ID" | jq -r '.scan.agentReadabilityScore // 0')
echo "Agent Readability: $SCORE/100"
[ "$SCORE" -ge 85 ] || { echo "Below the Agent-Ready tier (85)"; exit 1; }`;

  const errorShape = `{ "error": "API rate limit exceeded (60 scans / hour per key)." }`;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      <div className="grid gap-10 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(var(--nav-height)+2rem)]">
            <DocsToc items={TOC} variant="rail" />
          </div>
        </aside>

        <article className="min-w-0 max-w-3xl">
          <header id="overview" className="scroll-mt-24">
            <p className={EYEBROW_CLASS}>Developer API</p>
            <h1 className="mt-3 text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F6FA] sm:text-[2.75rem]">
              Parsory API reference
            </h1>
            <p className="mt-4 max-w-2xl text-pretty text-[15px] leading-relaxed text-[#9BA3B3]">
              Queue deterministic agent-readability scans from CI/CD, release checks or monitoring, stream the
              pipeline live, pull typed results, Headless Kits and score badges, and call hosted MCP surfaces or the
              Pro Remote MCP server.
            </p>
            <dl className="mt-7 divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#101018]">
              {quickFacts.map((fact) => (
                <div key={fact.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-[13px] font-medium text-[#8A93A5]">{fact.label}</dt>
                  <dd className={cn("text-[14px] text-[#E6E9F5]", fact.code && "break-all font-mono text-[13px]")}>{fact.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <GatedLink
                href="/dashboard?tab=api-keys"
                reason="Private Preview — verify your whitelisted email to manage API keys."
                className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}
              >
                Create an API key
                <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
              </GatedLink>
              <p className="text-xs text-[#7D8597]">Keys are shown once and stored hashed.</p>
            </div>
            <div className="mt-8 lg:hidden">
              <DocsToc items={TOC} variant="chips" />
            </div>
          </header>

          <div className="mt-12 space-y-12">
            <DocSection id="authentication" title="Authentication">
              <p>
                Programmatic scans authenticate with a Bearer token. Create <InlineCode>prs_live_…</InlineCode> keys
                in the dashboard and send them in the <InlineCode>Authorization</InlineCode> header. Store keys as CI
                secrets; revoking one takes effect immediately.
              </p>
              <CodeBlock label="Header" language="plain" code="Authorization: Bearer prs_live_your_api_key" />
              <p>
                Reading results needs no key for public scans. Private scans are visible only to their owner&apos;s
                signed-in session, and the Headless Kit download always requires that session.
              </p>
            </DocSection>

            <DocSection id="create-scan" eyebrow={<Endpoint method="POST" path="/api/v1/scan" />} title="Queue a scan">
              <p>
                Queues an SSRF-hardened deterministic scan of any public URL and returns immediately with links to
                poll, stream or open the report.
              </p>
              <FieldTable caption="Request body fields" rows={SCAN_FIELDS} />
              <CodeSwitcher caption="Request" variants={createScan} />
              <CodeBlock label="Response · 202 Accepted" language="json" code={scanResponse} />
            </DocSection>

            <DocSection id="get-scan" eyebrow={<Endpoint method="GET" path="/api/scan/{id}" />} title="Fetch the typed result">
              <p>
                Returns the full scan: scores, the 10 deterministic checks, DOM structure map, entities, machine-readable
                JSON and the generated <InlineCode>llms.txt</InlineCode>. Poll every few seconds until{" "}
                <InlineCode>status</InlineCode> is <InlineCode>completed</InlineCode> or <InlineCode>failed</InlineCode>.
              </p>
              <CodeSwitcher caption="Request" variants={getScan} />
              <CodeBlock label="Response · 200 (abridged)" language="json" code={resultResponse} />
            </DocSection>

            <DocSection id="stream" eyebrow={<Endpoint method="GET" path="/api/scan/{id}/stream" />} title="Stream pipeline events">
              <p>
                Server-Sent Events across <InlineCode>parse → perceive → analyze → signalize</InlineCode>. Each stage
                arrives as a <InlineCode>stage</InlineCode> event; the stream closes after the terminal event or 60
                seconds, so reconnect or fall back to polling the result.
              </p>
              <CodeSwitcher caption="Subscribe" variants={stream} />
              <CodeBlock label="Event · text/event-stream" language="plain" code={streamEvent} />
            </DocSection>

            <DocSection id="fix-pack" eyebrow={<Endpoint method="GET" path="/api/scan/{id}/fix-pack" />} title="Download the Headless Kit ZIP">
              <p>
                Builds the {FIX_PACK_FILES.length}-file Headless Transformation Kit for a completed scan as{" "}
                <InlineCode>application/zip</InlineCode>. The endpoint is session-authenticated: it works in the browser
                after the 6-digit email sign-in, not with API keys (use <InlineCode>parsory_generate_headless_kit</InlineCode>{" "}
                over Remote MCP for automation).
              </p>
              <ul className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.07]">
                {FIX_PACK_FILES.map((file) => (
                  <li key={file} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                    <span className="font-mono text-xs text-[#E6E9F5]">{file}</span>
                    <span className="text-xs text-[#9BA3B3]">{FIX_PACK_NOTES[file]}</span>
                  </li>
                ))}
              </ul>
              <CodeSwitcher caption="Download" variants={fixPack} />
              <p className="text-xs">
                Errors: <InlineCode>401</InlineCode> with <InlineCode>{'"code": "AUTH_REQUIRED"'}</InlineCode> without a
                session, <InlineCode>402</InlineCode> with <InlineCode>{'"code": "PAYMENT_REQUIRED"'}</InlineCode> until the
                report is unlocked, <InlineCode>400</InlineCode> for a malformed id, <InlineCode>404</InlineCode> for an
                unknown scan, <InlineCode>409</InlineCode> while the scan is still running and <InlineCode>429</InlineCode>{" "}
                when downloads are rate limited.
              </p>
            </DocSection>

            <DocSection
              id="hosted-surfaces"
              eyebrow={<Endpoint method="POST" path="/api/surface/{domain}/mcp" />}
              title="Hosted Live MCP Surfaces"
            >
              <p>
                Pro Continuous compiles every monitored domain into a hosted, read-only agent surface: a Streamable HTTP
                MCP endpoint (JSON-RPC 2.0, protocol <InlineCode>2025-03-26</InlineCode>) plus the manifests agents look
                for. It always serves the domain&apos;s latest completed public scan, so every new scan updates it. Callers
                need no key; CORS is open and each IP may send 120 requests per minute per domain.
              </p>
              <div className="min-w-0 overflow-x-auto rounded-xl border border-white/[0.07]">
                <table className="w-full min-w-[36rem] text-left text-xs">
                  <caption className="sr-only">Hosted surface endpoints</caption>
                  <thead className="border-b border-white/[0.07] text-xs text-[#8A93A5]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">Endpoint</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Content</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Purpose</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {SURFACE_ARTIFACTS.map((row) => (
                      <tr key={row.path}>
                        <td className="px-4 py-2.5 align-top font-mono text-[#E6E9F5]">{row.path}</td>
                        <td className="px-4 py-2.5 align-top font-mono text-[#A9A1FF]">{row.type}</td>
                        <td className="px-4 py-2.5 align-top text-[#9BA3B3]">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.07]">
                {SURFACE_TOOLS.map((tool) => (
                  <li key={tool.name} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                    <span className="font-mono text-xs text-[#E6E9F5]">
                      {tool.name}
                      {tool.name === "search_content" && <span className="text-[#7D8597]">(query)</span>}
                    </span>
                    <span className="text-xs text-[#9BA3B3]">{tool.summary}</span>
                  </li>
                ))}
              </ul>
              <p>
                <InlineCode>{SHOWCASE_SURFACE_DOMAIN}</InlineCode> is an open showcase that is always live, so you can call
                it right now. Any other domain answers <InlineCode>402</InlineCode> (
                <InlineCode>HOSTED_SURFACE_PRO_REQUIRED</InlineCode>) until a Pro Continuous account monitors it, and{" "}
                <InlineCode>404</InlineCode> (<InlineCode>NO_SCAN_FOUND</InlineCode>) before its first completed public scan.
              </p>
              <CodeSwitcher caption="Live showcase call" variants={surfaceCall} />
              <CodeBlock label="Response · 200 (abridged)" language="json" code={surfaceResponse} />
              <p>
                Serve the manifests from your own domain with one rewrite per file. Your DNS and host stay as they are;
                the Server Card points agents at the hosted endpoint.
              </p>
              <CodeBlock label="vercel.json" language="json" code={vercelRewrites} />
              <CodeBlock label="nginx.conf" language="plain" code={nginxRewrites} />
            </DocSection>

            <DocSection id="remote-mcp" eyebrow={<Endpoint method="POST" path="/api/mcp" />} title="Pro Remote MCP server">
              <p>
                Parsory itself as an MCP server for your agents and IDEs: audit URLs, read full reports and generate
                Headless Kits from Claude Desktop, Cursor or VS Code Copilot. Streamable HTTP, JSON-RPC 2.0, authenticated
                with a Pro Continuous API key (<InlineCode>Authorization: Bearer prs_live_…</InlineCode>).
              </p>
              <div className="min-w-0 overflow-x-auto rounded-xl border border-white/[0.07]">
                <table className="w-full min-w-[34rem] text-left text-xs">
                  <caption className="sr-only">Remote MCP tools</caption>
                  <thead className="border-b border-white/[0.07] text-xs text-[#8A93A5]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">Tool</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Arguments</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Returns</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {REMOTE_MCP_TOOLS.map((tool) => (
                      <tr key={tool.name}>
                        <td className="px-4 py-2.5 align-top font-mono font-semibold text-[#E6E9F5]">{tool.name}</td>
                        <td className="px-4 py-2.5 align-top font-mono text-[#A9A1FF]">{tool.args}</td>
                        <td className="px-4 py-2.5 align-top text-[#9BA3B3]">{tool.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <CodeSwitcher caption="mcp.json" variants={remoteMcpConfigs(remoteMcpEndpoint)} />
              <ul className="space-y-1 text-xs">
                {REMOTE_MCP_CONFIG_FILES.map((entry) => (
                  <li key={entry.client}>
                    {entry.client}: <InlineCode>{entry.file}</InlineCode> ({entry.note})
                  </li>
                ))}
              </ul>
              <CodeBlock label="curl · tools/list" language="shell" code={remoteMcpList} />
              <p className="text-xs">
                Errors: <InlineCode>401</InlineCode> (<InlineCode>-32001</InlineCode>) for a missing or revoked key,{" "}
                <InlineCode>402</InlineCode> (<InlineCode>-32002</InlineCode>) without Pro Continuous and{" "}
                <InlineCode>429</InlineCode> (<InlineCode>-32029</InlineCode>) above the hourly per-key limit.
              </p>
            </DocSection>

            <DocSection id="badges" eyebrow={<Endpoint method="GET" path="/api/badge/{domain}" />} title="Embed an SVG score badge">
              <p>
                A cacheable SVG with the latest completed public score of any domain, tinted by tier and cached for five
                minutes.
              </p>
              <figure className="rounded-xl border border-white/[0.07] bg-[#0B0B12]">
                <div className="flex min-h-28 items-center justify-center px-4 py-8">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={badgePreview} alt="Example badge: example.app, 94 out of 100, Agent-Ready" width={238} height={28} className="h-7 w-auto max-w-full" />
                </div>
                <figcaption className="border-t border-white/[0.06] px-4 py-2.5 text-xs text-[#8A93A5]">
                  Illustrative badge · rendered by the production badge renderer
                </figcaption>
              </figure>
              <CodeBlock label="Markdown" language="markdown" code={badgeMarkdown} />
              <CodeBlock label="HTML" language="html" code={badgeHtml} />
            </DocSection>

            <DocSection id="ci-gate" title="Gate a release on agent readability">
              <p>
                Queue a scan, poll until it finishes, then fail the pipeline below the Agent-Ready tier (85). Requires{" "}
                <InlineCode>curl</InlineCode> and <InlineCode>jq</InlineCode>.
              </p>
              <CodeBlock label="ci/parsory-gate.sh" language="shell" code={ciScript} lineNumbers />
            </DocSection>

            <DocSection id="errors" title="Rate limits & errors">
              <p>
                API keys can queue 60 scans per hour each; anonymous web scans are limited per IP. Errors return JSON with
                an <InlineCode>error</InlineCode> message (and a <InlineCode>code</InlineCode> where one helps).
              </p>
              <CodeBlock label="Error body" language="json" code={errorShape} />
              <div className="min-w-0 overflow-x-auto rounded-xl border border-white/[0.07]">
                <table className="w-full min-w-[28rem] text-left text-xs">
                  <caption className="sr-only">HTTP status codes</caption>
                  <thead className="border-b border-white/[0.07] text-xs text-[#8A93A5]">
                    <tr>
                      <th scope="col" className="w-20 px-4 py-2.5 font-medium">Status</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Meaning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {ERRORS.map((item) => (
                      <tr key={item.code}>
                        <td className="px-4 py-2.5 align-top font-mono font-semibold text-[#E6E9F5]">{item.code}</td>
                        <td className="px-4 py-2.5 align-top text-[#9BA3B3]">{item.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DocSection>
          </div>
        </article>
      </div>
    </div>
  );
}
