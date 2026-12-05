/**
 * Pure view-models for the Headless Bridge panels of the scan report: the
 * 3-pillar strip, the open-protocol matrix and the hosted MCP surface. No
 * React, no DOM: safe during SSR and unit-tested.
 *
 * The hosted-surface payload builders mirror src/lib/surface/compiler.ts,
 * which serves /api/surface/{domain}/mcp. That module imports the database, so
 * client code cannot import it; a parity test pins both implementations to
 * the same output (__tests__/headless-bridge-model.test.ts).
 */
import { normalizeDomain } from "@/lib/utils/url";
import type {
  DetectedStack,
  MachineOutputJson,
  OpenProtocolSignals,
  PillarScores,
  ScanResult,
} from "@/types/scan";

/* -------------------------------------------------------------------------- */
/* Stack & pillars                                                             */
/* -------------------------------------------------------------------------- */

export const STACK_LABELS: Record<DetectedStack, string> = {
  nextjs: "Next.js",
  "react-spa": "React SPA",
  astro: "Astro",
  shopify: "Shopify",
  wordpress: "WordPress",
  "static-html": "Static HTML",
  unknown: "Unknown stack",
};

/** Display label for a detected stack; null for scans that never measured one. */
export function stackLabel(stack: DetectedStack | string | null | undefined): string | null {
  if (!stack) return null;
  return (STACK_LABELS as Record<string, string | undefined>)[stack] ?? null;
}

export const PILLARS = [
  {
    key: "perception",
    label: "Perception",
    measures: "Raw HTTP vs. Chromium retention, AI crawler access, WAF & TTFB",
  },
  {
    key: "structure",
    label: "Structure",
    measures: "Schema.org JSON-LD, metadata, landmarks, headings & token density",
  },
  {
    key: "operability",
    label: "Operability",
    measures: "/llms.txt, MCP Server Card, API Catalog, Markdown, Content-Signal & actions",
  },
] as const satisfies ReadonlyArray<{ key: keyof PillarScores; label: string; measures: string }>;

function readScore(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Pillar scores clamped to 0-100, or null when the scan predates the 3-pillar engine. */
export function readPillars(pillars: Partial<PillarScores> | null | undefined): PillarScores | null {
  if (!pillars) return null;
  const perception = readScore(pillars.perception);
  const structure = readScore(pillars.structure);
  const operability = readScore(pillars.operability);
  if (perception === null || structure === null || operability === null) return null;
  return { perception, structure, operability };
}

/* -------------------------------------------------------------------------- */
/* Open agent-web protocol matrix                                              */
/* -------------------------------------------------------------------------- */

export type ProtocolState = "found" | "partial" | "missing" | "optional" | "unmeasured";

export interface ProtocolRow {
  id: string;
  /** Header, path or protocol name as agents see it. */
  label: string;
  /** Header names and paths render in mono. */
  mono: boolean;
  /** The standard behind the signal. */
  standard: string;
  state: ProtocolState;
  detail: string;
}

export interface ProtocolMatrix {
  rows: ProtocolRow[];
  /** Rows that count toward coverage (commerce is optional and excluded). */
  scored: number;
  found: number;
  partial: number;
  /** True for scans that predate the open-protocol probe (pre-v1.1 rows). */
  legacy: boolean;
}

type Telemetry = Partial<MachineOutputJson["telemetry"]> | null | undefined;

/** Legacy rows only carry optional telemetry booleans; undefined means "not measured". */
function fromFlag(flag: boolean | undefined, found: string, missing: string): Pick<ProtocolRow, "state" | "detail"> {
  if (flag === undefined) return { state: "unmeasured", detail: "Not measured in this scan" };
  return flag ? { state: "found", detail: found } : { state: "missing", detail: missing };
}

function contentSignalDetail(signals: OpenProtocolSignals["contentSignal"]): string {
  const parts: string[] = [];
  if (signals.search) parts.push(`search=${signals.search}`);
  if (signals.aiInput) parts.push(`ai-input=${signals.aiInput}`);
  if (signals.aiTrain) parts.push(`ai-train=${signals.aiTrain}`);
  if (parts.length > 0) return parts.join(", ");
  return signals.raw?.trim() || "Declared in robots.txt";
}

/**
 * Eight discovery and action signals, in the order an agent meets them.
 * Commerce protocols are neutral "Optional" when absent: most sites sell
 * nothing an agent could pay for.
 */
export function buildProtocolMatrix(
  protocols: OpenProtocolSignals | null | undefined,
  telemetry: Telemetry,
): ProtocolMatrix {
  const legacy = !protocols;
  const rows: ProtocolRow[] = [];

  const contentSignal: Pick<ProtocolRow, "state" | "detail"> = protocols
    ? protocols.contentSignal?.present
      ? { state: "found", detail: contentSignalDetail(protocols.contentSignal) }
      : { state: "missing", detail: "No AI search, input or training policy" }
    : fromFlag(telemetry?.hasContentSignal, "Declared in robots.txt", "No AI search, input or training policy");
  rows.push({ id: "content-signal", label: "Content-Signal", mono: true, standard: "robots.txt usage policy", ...contentSignal });

  const markdown: Pick<ProtocolRow, "state" | "detail"> = fromFlag(
    telemetry?.supportsMarkdownAccept,
    "Serves Markdown to agents",
    "HTML only",
  );
  rows.push({ id: "markdown", label: "Accept: text/markdown", mono: true, standard: "Content negotiation", ...markdown });

  const relations = (protocols?.agentLinkRelations ?? []).filter((rel) => typeof rel === "string" && rel.length > 0);
  const linkHeaders: Pick<ProtocolRow, "state" | "detail"> = protocols
    ? protocols.hasAgentLinkHeaders
      ? { state: "found", detail: relations.length > 0 ? relations.slice(0, 4).join(", ") : "Agent relations present" }
      : { state: "missing", detail: "No agent discovery relations" }
    : fromFlag(telemetry?.hasAgentLinkHeaders, "Agent relations present", "No agent discovery relations");
  rows.push({ id: "link-headers", label: "Link", mono: true, standard: "RFC 8288 response headers", ...linkHeaders });

  const serverCard: Pick<ProtocolRow, "state" | "detail"> = protocols
    ? protocols.hasMcpServerCard
      ? { state: "found", detail: "MCP server discoverable" }
      : protocols.hasLegacyMcpJson
        ? { state: "partial", detail: "Legacy /.well-known/mcp.json only" }
        : { state: "missing", detail: "No MCP server advertised" }
    : fromFlag(telemetry?.hasMcpServerCard, "MCP server discoverable", "No MCP server advertised");
  rows.push({
    id: "server-card",
    label: "/.well-known/mcp/server-card.json",
    mono: true,
    standard: "MCP Server Card (SEP-1649)",
    ...serverCard,
  });

  const apiCatalog: Pick<ProtocolRow, "state" | "detail"> = protocols
    ? protocols.hasApiCatalog
      ? { state: "found", detail: "APIs listed for agents" }
      : protocols.hasOpenApiSpec
        ? { state: "partial", detail: "OpenAPI spec, no catalog" }
        : { state: "missing", detail: "No machine-readable API index" }
    : fromFlag(telemetry?.hasApiCatalog, "APIs listed for agents", "No machine-readable API index");
  rows.push({ id: "api-catalog", label: "/.well-known/api-catalog", mono: true, standard: "RFC 9727 API Catalog", ...apiCatalog });

  const skills: Pick<ProtocolRow, "state" | "detail"> = protocols
    ? protocols.hasAgentSkills
      ? { state: "found", detail: "Skills index published" }
      : { state: "missing", detail: "No skills index" }
    : fromFlag(telemetry?.hasAgentSkills, "Skills index published", "No skills index");
  rows.push({ id: "agent-skills", label: "/.well-known/agent-skills", mono: true, standard: "Agent Skills discovery", ...skills });

  let actions: Pick<ProtocolRow, "state" | "detail">;
  if (protocols) {
    const kinds = [
      protocols.hasPotentialActions ? "Schema.org PotentialAction" : null,
      protocols.hasWebMcp ? "WebMCP tools" : null,
    ].filter((kind): kind is string => kind !== null);
    actions =
      kinds.length > 0
        ? { state: "found", detail: kinds.join(" + ") }
        : { state: "missing", detail: "No machine-callable actions" };
  } else if (telemetry?.hasPotentialActions === undefined && telemetry?.hasWebMcp === undefined) {
    actions = { state: "unmeasured", detail: "Not measured in this scan" };
  } else {
    actions =
      telemetry?.hasPotentialActions || telemetry?.hasWebMcp
        ? { state: "found", detail: "Callable actions declared" }
        : { state: "missing", detail: "No machine-callable actions" };
  }
  rows.push({ id: "actions", label: "PotentialAction · WebMCP", mono: false, standard: "Callable actions", ...actions });

  const commerceList = (protocols?.commerceProtocols ?? []).filter((item) => typeof item === "string" && item.length > 0);
  const commerce: Pick<ProtocolRow, "state" | "detail"> = !protocols
    ? { state: "unmeasured", detail: "Not measured in this scan" }
    : commerceList.length > 0
      ? { state: "found", detail: commerceList.join(", ") }
      : { state: "optional", detail: "None detected, optional unless agents pay" };
  rows.push({ id: "commerce", label: "x402 · UCP · ACP", mono: false, standard: "Agentic commerce", ...commerce });

  const scoredRows = rows.filter((row) => row.id !== "commerce");
  return {
    rows,
    scored: scoredRows.length,
    found: scoredRows.filter((row) => row.state === "found").length,
    partial: scoredRows.filter((row) => row.state === "partial").length,
    legacy,
  };
}

/* -------------------------------------------------------------------------- */
/* Hosted Live MCP Surface                                                     */
/* -------------------------------------------------------------------------- */

/** The open public demo surface: always live, no plan required. */
export const SHOWCASE_SURFACE_DOMAIN = "parsory.com";

export const SURFACE_TOOLS = [
  { name: "get_overview", summary: "Canonical URL, identity, summary, stack, Schema.org types and entities." },
  { name: "get_pricing", summary: "Verified Offer price, discovered /pricing routes and pricing entities." },
  { name: "list_sections", summary: "H1-H3 sections, commercial and docs routes, navigation and capabilities." },
  { name: "search_content", summary: "Deterministic keyword lookup across sections, entities, routes and links." },
] as const satisfies ReadonlyArray<{ name: string; summary: string }>;

export type SurfaceToolName = (typeof SURFACE_TOOLS)[number]["name"];

export const DEFAULT_SEARCH_QUERY = "pricing";

/** The surface rejects longer `search_content` queries. */
export const SEARCH_QUERY_MAX = 200;

/** Mirrors the compiler's domain sanitizer (same fallback). */
export function cleanSurfaceDomain(raw: string): string {
  return normalizeDomain(raw).replace(/[^a-z0-9.-]/g, "") || "example.com";
}

export interface SurfaceEndpoints {
  mcp: string;
  llmsTxt: string;
  llmsFullTxt: string;
  serverCard: string;
  apiCatalog: string;
}

export function surfaceEndpoints(origin: string, rawDomain: string): SurfaceEndpoints {
  const base = `${origin.replace(/\/+$/, "")}/api/surface/${encodeURIComponent(cleanSurfaceDomain(rawDomain))}`;
  return {
    mcp: `${base}/mcp`,
    llmsTxt: `${base}/llms.txt`,
    llmsFullTxt: `${base}/llms-full.txt`,
    serverCard: `${base}/server-card.json`,
    apiCatalog: `${base}/api-catalog`,
  };
}

export interface SurfacePayloads {
  overview: Record<string, unknown>;
  pricing: Record<string, unknown>;
  sections: Record<string, unknown>;
}

/** The three static tool payloads, exactly as the hosted surface compiles them. */
export function buildSurfacePayloads(scan: ScanResult, appOrigin: string): SurfacePayloads {
  const domain = cleanSurfaceDomain(scan.normalizedDomain);
  const endpoints = surfaceEndpoints(appOrigin, domain);
  const mo = scan.machineOutputJson;
  const entities = scan.entities ?? mo?.entities ?? [];
  const scannedAt = scan.completedAt || scan.createdAt;

  // The compiler reads the organization from scan.entities only (no machine-output fallback).
  const orgLabel = scan.entities?.find((e) => e.type === "Organization")?.label || mo?.title || domain;
  const summary = mo?.description || mo?.summaryExcerpt || `Compiled read-only agent surface for ${domain}.`;

  const overview = {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    canonicalUrl: mo?.canonicalUrl || scan.targetUrl,
    name: orgLabel,
    title: mo?.title || orgLabel,
    summary,
    detectedStack: mo?.detectedStack ?? "unknown",
    schemaTypes: mo?.schemaTypes ?? [],
    entities: entities.slice(0, 12),
    scores: {
      agentReadability: scan.agentReadabilityScore,
      metadataIntegrity: scan.metadataIntegrityScore,
      pillars: mo?.pillars ?? null,
    },
    hostedEndpoints: {
      mcp: endpoints.mcp,
      llmsTxt: endpoints.llmsTxt,
      llmsFullTxt: endpoints.llmsFullTxt,
      serverCard: endpoints.serverCard,
      apiCatalog: endpoints.apiCatalog,
    },
    scannedAt,
  };

  const routes = mo?.discoveredRoutes ?? [];
  const pricingRoutes = routes.filter((r) => r.kind === "pricing" || r.hasPricingSignal);
  const pricingEntities = entities.filter((e) => e.type === "Pricing");
  const pricing = {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    verifiedPrice:
      mo?.generativeUiPreview?.after.verifiedPrice ??
      mo?.generativeUiPreview?.before.detectedPrice ??
      pricingRoutes[0]?.detectedPrice ??
      pricingEntities[0]?.label ??
      null,
    pricingEntities,
    pricingRoutes: pricingRoutes.map((r) => ({
      path: r.path,
      url: `https://${domain}${r.path}`,
      title: r.title,
      detectedPrice: r.detectedPrice,
    })),
    scannedAt,
  };

  const sections = {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    headings: (mo?.headings ?? []).slice(0, 15),
    discoveredRoutes: routes.map((r) => ({
      kind: r.kind,
      path: r.path,
      url: `https://${domain}${r.path}`,
      title: r.title,
    })),
    keyLinks: (mo?.keyLinks ?? []).slice(0, 15),
    capabilities: mo?.capabilities ?? [],
    scannedAt,
  };

  return { overview, pricing, sections };
}

/**
 * `search_content`, as the hosted surface answers it: the same term split and
 * caps. An empty query yields the tool's error payload. Legacy headings
 * without text are skipped instead of throwing.
 */
export function buildSurfaceSearchPayload(scan: ScanResult, rawQuery: string): Record<string, unknown> {
  const query = rawQuery.trim();
  if (!query) return { error: "Provide a non-empty search query." };
  if (query.length > SEARCH_QUERY_MAX) return { error: `Keep the query under ${SEARCH_QUERY_MAX + 1} characters.` };

  const domain = cleanSurfaceDomain(scan.normalizedDomain);
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const matchesTerm = (text: string) => {
    const lower = text.toLowerCase();
    return terms.length === 0 ? lower.includes(query.toLowerCase()) : terms.some((t) => lower.includes(t));
  };

  const mo = scan.machineOutputJson;
  const headings = (mo?.headings ?? []).filter((h) => typeof h?.text === "string" && matchesTerm(h.text));
  const entities = (scan.entities ?? mo?.entities ?? []).filter((e) => matchesTerm(`${e.type} ${e.label} ${e.value ?? ""}`));
  const links = (mo?.keyLinks ?? []).filter((l) => matchesTerm(`${l.label} ${l.href}`));
  const routes = (mo?.discoveredRoutes ?? []).filter((r) => matchesTerm(`${r.path} ${r.title ?? ""} ${r.detectedPrice ?? ""}`));

  return {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    query,
    totalMatches: headings.length + entities.length + links.length + routes.length,
    headings: headings.slice(0, 10),
    entities: entities.slice(0, 10),
    routes: routes.slice(0, 5),
    links: links.slice(0, 10),
  };
}

/** JSON-RPC 2.0 `tools/call` body for one surface tool. */
export function surfaceToolRequest(tool: SurfaceToolName, query: string, id: number | string = 1) {
  return {
    jsonrpc: "2.0" as const,
    id,
    method: "tools/call" as const,
    params: {
      name: tool,
      arguments: tool === "search_content" ? { query: query.trim() } : {},
    },
  };
}

export type SurfaceStatus = "checking" | "live" | "pro-required" | "no-scan" | "unavailable";

/** GET /api/surface/{domain}/mcp answers 200 when live, 402 without Pro, 404 without a public scan. */
export function surfaceStatusFromHttp(status: number): SurfaceStatus {
  if (status === 200) return "live";
  if (status === 402) return "pro-required";
  if (status === 404) return "no-scan";
  return "unavailable";
}

/**
 * Unwraps a JSON-RPC response: the tool's JSON text when present (parsed),
 * otherwise the result, plus the error message for RPC or tool errors.
 */
export function readSurfaceRpcBody(body: unknown): { payload: unknown; error: string | null } {
  if (!body || typeof body !== "object") {
    return { payload: body ?? null, error: typeof body === "string" && body ? null : "Empty response body." };
  }
  const record = body as {
    error?: { message?: unknown } | null;
    result?: { content?: Array<{ text?: unknown }>; isError?: unknown } | null;
  };
  if (record.error) {
    return {
      payload: body,
      error: typeof record.error.message === "string" ? record.error.message : "JSON-RPC error.",
    };
  }
  const text = record.result?.content?.[0]?.text;
  if (typeof text !== "string") return { payload: record.result ?? body, error: null };

  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Plain-text tool output stays a string.
  }
  if (record.result?.isError) {
    const message =
      parsed && typeof parsed === "object" && typeof (parsed as { error?: unknown }).error === "string"
        ? (parsed as { error: string }).error
        : "Tool returned an error.";
    return { payload: parsed, error: message };
  }
  return { payload: parsed, error: null };
}
