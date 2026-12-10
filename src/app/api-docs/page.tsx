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
import { CopyButton } from "@/components/ui/CopyButton";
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

type HttpMethod = "GET" | "POST";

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

/** The three highest-intent entry points, one jump from the top of the page. */
const QUICK_JUMPS: ReadonlyArray<{ method: HttpMethod; path: string; href: string; note: string }> = [
  { method: "POST", path: "/api/v1/scan", href: "#create-scan", note: "Queue a scan" },
  { method: "POST", path: "/api/surface/{domain}/mcp", href: "#hosted-surfaces", note: "Call a hosted surface" },
  { method: "POST", path: "/api/mcp", href: "#remote-mcp", note: "Pro Remote MCP" },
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

/** One rewrite per manifest: the path agents request on your domain → the hosted surface file. */
const SURFACE_REWRITES = [
  { source: "/llms.txt", file: "llms.txt" },
  { source: "/llms-full.txt", file: "llms-full.txt" },
  { source: "/.well-known/mcp/server-card.json", file: "server-card.json" },
  { source: "/.well-known/api-catalog", file: "api-catalog" },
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
      {eyebrow && <div className="mb-3">{eyebrow}</div>}
      <h2 id={`${id}-title`} className="text-xl font-semibold tracking-[-0.015em] text-[#F5F6FA]">
        {title}
      </h2>
      <div className="mt-4 space-y-5 text-sm leading-relaxed text-[#9BA3B3]">{children}</div>
    </section>
  );
}

/** Indigo for writes, signal mint for reads: tints, never solid fills. */
const METHOD_BADGE: Record<HttpMethod, string> = {
  POST: "border-[#6A5CFF]/35 bg-[#6A5CFF]/12 text-[#BEB7FF]",
  GET: "border-[#34D399]/30 bg-[#34D399]/10 text-[#6EE7B7]",
};

function MethodBadge({ method }: { method: HttpMethod }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-[5px] border px-1.5 font-mono text-[10.5px] font-semibold tracking-[0.04em]",
        METHOD_BADGE[method],
      )}
    >
      {method}
    </span>
  );
}

/** Path with its `{param}` segments tinted, so the templated parts read at a glance. */
function EndpointPath({ path }: { path: string }) {
  return (
    <>
      {path
        .split(/(\{[^}]+\})/)
        .filter(Boolean)
        .map((part, index) =>
          part.startsWith("{") ? (
            <span key={index} className="text-[#C4A1FF]">
              {part}
            </span>
          ) : (
            <span key={index}>{part}</span>
          ),
        )}
    </>
  );
}

/** Endpoint strip above a section title; one click selects the whole path for copying. */
function Endpoint({ method, path }: { method: HttpMethod; path: string }) {
  return (
    <p className="inline-flex max-w-full items-center gap-2.5 rounded-lg border border-white/[0.07] bg-[#0E0E17] px-3 py-1.5 font-mono text-[12px]">
      <MethodBadge method={method} />
      <span className="min-w-0 select-all break-all text-[#F5F6FA]">
        <EndpointPath path={path} />
      </span>
    </p>
  );
}

function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-[5px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[12px] text-[#ECEFF9]">
      {children}
    </code>
  );
}

type CellTone = "name" | "type" | "prose";

const CELL_TONE: Record<CellTone, string> = {
  name: "font-mono font-semibold text-[#ECEFF9]",
  type: "font-mono text-[#A9A1FF]",
  prose: "text-[#9BA3B3]",
};

interface RefColumn {
  label: string;
  tone: CellTone;
  /** Column share from `xl` (`xl:w-[..]`); the last column takes the rest. */
  width?: string;
}

/**
 * Every reference table on the page: a recessed header row and a whisper of
 * row hover. From `xl` (the full 768px article column) the columns keep fixed
 * proportions; below it they size to content and the table scrolls sideways
 * past `minWidth`, so mono paths and tool names never wrap mid-token.
 */
function RefTable({
  caption,
  columns,
  rows,
  minWidth,
}: {
  caption: string;
  columns: readonly RefColumn[];
  rows: ReadonlyArray<{ key: string; cells: readonly ReactNode[] }>;
  minWidth: string;
}) {
  return (
    <div className="min-w-0 overflow-x-auto rounded-xl border border-white/[0.07]">
      <table className={cn("w-full text-left text-xs xl:table-fixed", minWidth)}>
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          {columns.map((column) => (
            <col key={column.label} className={column.width} />
          ))}
        </colgroup>
        <thead className="border-b border-white/[0.07] bg-[#0C0C14] text-[11.5px] text-[#8A93A5]">
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className="px-4 py-2.5 font-medium">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.map((row) => (
            <tr key={row.key} className="transition-colors duration-150 hover:bg-white/[0.015]">
              {row.cells.map((cell, index) => (
                <td key={index} className={cn("px-4 py-2.5 align-top", CELL_TONE[columns[index]?.tone ?? "prose"])}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Two-column name → note list (kit files, surface tools) in the same skin as `RefTable`. */
function RefList({ rows, columns }: { rows: ReadonlyArray<{ key: string; name: ReactNode; note: ReactNode }>; columns: string }) {
  return (
    <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.07]">
      {rows.map((row) => (
        <li key={row.key} className={cn("grid gap-1 px-4 py-2.5 transition-colors duration-150 hover:bg-white/[0.015] sm:gap-4", columns)}>
          <span className="font-mono text-xs text-[#ECEFF9]">{row.name}</span>
          <span className="text-xs text-[#9BA3B3]">{row.note}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ApiDocsPage() {
  const base = getPublicAppOrigin();

  // `code`: the value is literal (URL / header) and renders in mono; `copy`: one-click copy.
  const quickFacts = [
    { label: "Base URL", value: base, code: true, copy: true },
    { label: "Auth", value: "Authorization: Bearer prs_live_…", code: true, copy: false },
    { label: "Rate limit", value: "60 scans per hour per key", code: false, copy: false },
    { label: "Remote MCP", value: `${base}/api/mcp`, code: true, copy: true },
    { label: "Formats", value: "JSON, JSON-RPC 2.0, Server-Sent Events, SVG and ZIP", code: false, copy: false },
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
    {
      id: "curl",
      label: "cURL",
      language: "shell" as const,
      code: `curl -H "Authorization: Bearer $PARSORY_API_KEY" \\
  ${base}/api/scan/${SCAN_ID}`,
    },
    {
      id: "ts",
      label: "TypeScript",
      language: "typescript" as const,
      code: `const res = await fetch(\`${base}/api/scan/\${scanId}\`, {
  headers: { Authorization: \`Bearer \${process.env.PARSORY_API_KEY}\` },
});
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

  // SSE frames carry their JSON on a single `data:` line by spec, so this one scrolls.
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

  const surfaceCall = [
    {
      id: "curl",
      label: "cURL",
      language: "shell" as const,
      // Quoted heredoc: a readable two-line payload, no shell expansion.
      code: `curl -s -X POST ${base}/api/surface/${SHOWCASE_SURFACE_DOMAIN}/mcp \\
  -H "Content-Type: application/json" \\
  -d @- <<'JSON'
{"jsonrpc": "2.0", "id": 1, "method": "tools/call",
 "params": {"name": "get_overview", "arguments": {}}}
JSON`,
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
        "text": "{\\"compiledBy\\": \\"parsory\\", \\"mode\\": \\"read-only-compiled-surface\\", …}"
      }
    ]
  }
}`;

  // Pretty-printed so every line fits the article column (no sideways scroll at desktop widths).
  const surfaceBase = `${base}/api/surface/example.com`;
  const vercelRewrites = JSON.stringify(
    {
      rewrites: SURFACE_REWRITES.map((rewrite) => ({
        source: rewrite.source,
        destination: `${surfaceBase}/${rewrite.file}`,
      })),
    },
    null,
    2,
  );
  const nginxRewrites = SURFACE_REWRITES.map(
    (rewrite) => `location = ${rewrite.source} {
    proxy_pass ${surfaceBase}/${rewrite.file};
    proxy_ssl_server_name on;
}`,
  ).join("\n\n");

  const remoteMcpEndpoint = `${base}/api/mcp`;
  const remoteMcpList = `curl -s -X POST ${remoteMcpEndpoint} \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  const badgeMarkdown = `[![Parsory Agent-Readiness](${base}/api/badge/example.com)](${base}/domain/example.com)`;
  const badgeHtml = `<a href="${base}/domain/example.com" target="_blank" rel="noopener noreferrer">
  <img src="${base}/api/badge/example.com" alt="Parsory Agent-Readiness Score" />
</a>`;
  // Illustrative badge from the real renderer: never a live, failing domain.
  const badgePreview = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderParsoryBadgeSvg({ domain: "example.app", score: 94 }))}`;

  const ciScript = `#!/usr/bin/env bash
set -euo pipefail

SCAN_ID=$(curl -sS -X POST ${base}/api/v1/scan \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com"}' | jq -r '.scanId')

for _ in $(seq 1 40); do
  STATUS=$(curl -sS -H "Authorization: Bearer $PARSORY_API_KEY" \\
    "${base}/api/scan/$SCAN_ID" | jq -r '.scan.status')
  if [ "$STATUS" = "completed" ] || [ "$STATUS" = "failed" ]; then break; fi
  sleep 3
done

SCORE=$(curl -sS -H "Authorization: Bearer $PARSORY_API_KEY" \\
  "${base}/api/scan/$SCAN_ID" \\
  | jq -r '.scan.agentReadabilityScore // 0')
echo "Agent Readability: $SCORE/100"
if [ "$SCORE" -lt 85 ]; then
  echo "Below the Agent-Ready tier (85)"
  exit 1
fi`;

  const errorShape = `{ "error": "API rate limit exceeded (60 scans / hour per key)." }`;

  return (
    <div className="relative">
      {/* Observatory horizon: a faint indigo dome and ember warmth under the nav. Pure CSS; the
          content wrapper is `relative` so it paints above without creating a stacking context. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(52%_60%_at_58%_0%,rgba(106,92,255,0.10),rgba(6,6,10,0)_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-[radial-gradient(22%_44%_at_86%_0%,rgba(255,138,61,0.04),rgba(6,6,10,0)_70%)]"
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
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

              {/* API & MCP quick reference: the two endpoints people paste first carry a copy action. */}
              <section
                aria-labelledby="quick-reference-title"
                className="mt-7 overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D0D15] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]"
              >
                <div className="flex min-h-10 items-center border-b border-white/[0.06] bg-white/[0.02] px-4">
                  <h2 id="quick-reference-title" className="text-[12px] font-medium text-[#B5BCCB]">
                    API &amp; MCP quick reference
                  </h2>
                </div>
                <dl className="divide-y divide-white/[0.06]">
                  {quickFacts.map((fact) => (
                    <div
                      key={fact.label}
                      className="grid gap-1 px-4 py-2.5 sm:min-h-12 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-center sm:gap-4"
                    >
                      <dt className="text-[12.5px] font-medium text-[#8A93A5]">{fact.label}</dt>
                      <dd className="flex min-w-0 items-center justify-between gap-3">
                        <span
                          className={cn(
                            "min-w-0",
                            fact.code ? "break-all font-mono text-[13px] text-[#F5F6FA]" : "text-[13.5px] text-[#E6E9F5]",
                          )}
                        >
                          {fact.value}
                        </span>
                        {fact.copy && <CopyButton text={fact.value} ariaLabel={`Copy ${fact.label}`} />}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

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

              <nav aria-label="Key endpoints" className="mt-6">
                <ul className="grid divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,0.8fr)] sm:divide-x sm:divide-y-0">
                  {QUICK_JUMPS.map((jump) => (
                    <li key={jump.href} className="min-w-0">
                      <a
                        href={jump.href}
                        className="group/jump flex h-full min-h-11 flex-col justify-center gap-1.5 px-4 py-3 outline-none transition-colors duration-150 hover:bg-white/[0.02] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80"
                      >
                        <span className="flex min-w-0 items-center gap-2 font-mono text-[11.5px] text-[#E6E9F5]">
                          <MethodBadge method={jump.method} />
                          <span className="truncate">
                            <EndpointPath path={jump.path} />
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-[#8A93A5] transition-colors duration-150 group-hover/jump:text-[#C9CEDB]">
                          {jump.note}
                          <ArrowRight
                            aria-hidden="true"
                            className="h-3 w-3 transition-transform duration-200 group-hover/jump:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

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
                  Both <InlineCode>GET /api/scan/{"{id}"}</InlineCode> and{" "}
                  <InlineCode>GET /api/scan/{"{id}"}/stream</InlineCode> accept{" "}
                  <InlineCode>Authorization: Bearer prs_live_…</InlineCode> as well as a browser session cookie.
                  Unauthenticated requests to public scans return the Free teaser payload; send your Bearer key (or sign
                  in) for private scans and the full unredacted Pro payload. The ZIP download (
                  <InlineCode>/fix-pack</InlineCode>) requires a signed-in browser session.
                </p>
              </DocSection>

              <DocSection id="create-scan" eyebrow={<Endpoint method="POST" path="/api/v1/scan" />} title="Queue a scan">
                <p>
                  Queues an SSRF-hardened deterministic scan of any public URL and returns immediately with links to
                  poll, stream or open the report.
                </p>
                <RefTable
                  caption="Request body fields"
                  minWidth="min-w-[32rem]"
                  columns={[
                    { label: "Field", tone: "name", width: "xl:w-[22%]" },
                    { label: "Type", tone: "type", width: "xl:w-[32%]" },
                    { label: "Notes", tone: "prose" },
                  ]}
                  rows={SCAN_FIELDS.map((field) => ({ key: field.name, cells: [field.name, field.type, field.note] }))}
                />
                <CodeSwitcher caption="Request" variants={createScan} />
                <CodeBlock label="Response · 202 Accepted" language="json" code={scanResponse} />
              </DocSection>

              <DocSection id="get-scan" eyebrow={<Endpoint method="GET" path="/api/scan/{id}" />} title="Fetch the typed result">
                <p>
                  Returns the typed scan payload: scores, the 10 deterministic checks, DOM structure map, entities,
                  machine-readable JSON and generated <InlineCode>llms.txt</InlineCode>. Include your{" "}
                  <InlineCode>Authorization: Bearer</InlineCode> header for private scans and full unredacted Pro
                  artifacts (unauthenticated calls to public scans return the Free teaser). Poll every few seconds until{" "}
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
                <RefList
                  columns="sm:grid-cols-[13rem_minmax(0,1fr)]"
                  rows={FIX_PACK_FILES.map((file) => ({ key: file, name: file, note: FIX_PACK_NOTES[file] }))}
                />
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
                <RefTable
                  caption="Hosted surface endpoints"
                  minWidth="min-w-[36rem]"
                  columns={[
                    { label: "Endpoint", tone: "name", width: "xl:w-[41%]" },
                    { label: "Content", tone: "type", width: "xl:w-[25%]" },
                    { label: "Purpose", tone: "prose" },
                  ]}
                  rows={SURFACE_ARTIFACTS.map((row) => ({
                    key: row.path,
                    cells: [<EndpointPath key="path" path={row.path} />, row.type, row.note],
                  }))}
                />
                <RefList
                  columns="sm:grid-cols-[10rem_minmax(0,1fr)]"
                  rows={SURFACE_TOOLS.map((tool) => ({
                    key: tool.name,
                    name: (
                      <>
                        {tool.name}
                        {tool.name === "search_content" && <span className="text-[#7D8597]">(query)</span>}
                      </>
                    ),
                    note: tool.summary,
                  }))}
                />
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
                <RefTable
                  caption="Remote MCP tools"
                  minWidth="min-w-[34rem]"
                  columns={[
                    { label: "Tool", tone: "name", width: "xl:w-[33%]" },
                    { label: "Arguments", tone: "type", width: "xl:w-[27%]" },
                    { label: "Returns", tone: "prose" },
                  ]}
                  rows={REMOTE_MCP_TOOLS.map((tool) => ({ key: tool.name, cells: [tool.name, tool.args, tool.note] }))}
                />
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
                <figure className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0B0B12] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
                  <div className="flex min-h-28 items-center justify-center px-4 py-8">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={badgePreview} alt="Example badge: example.app, 94 out of 100, Agent-Ready" width={238} height={28} className="h-7 w-auto max-w-full" />
                  </div>
                  <figcaption className="border-t border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-xs text-[#8A93A5]">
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
                <RefTable
                  caption="HTTP status codes"
                  minWidth="min-w-[28rem]"
                  columns={[
                    { label: "Status", tone: "name", width: "w-20" },
                    { label: "Meaning", tone: "prose" },
                  ]}
                  rows={ERRORS.map((item) => ({ key: item.code, cells: [item.code, item.meaning] }))}
                />
              </DocSection>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
