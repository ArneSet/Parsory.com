import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { projects, scans, users } from "@/db/schema";
import { buildFixPackFiles } from "@/lib/scanner/fix-pack";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";
import { normalizeDomain } from "@/lib/utils/url";
import type { ScanResult } from "@/types/scan";

export const SURFACE_MCP_PROTOCOL_VERSION = "2025-03-26";
export const PUBLIC_DEMO_SURFACE_DOMAINS = new Set<string>(["parsory.com"]);

export const DOMAIN_SURFACE_MCP_TOOLS = [
  {
    name: "get_overview",
    description:
      "Returns verified canonical URL, identity, summary, detected stack, Schema.org types, and extracted entities for this domain.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_pricing",
    description:
      "Returns verified JSON-LD Offer prices, discovered /pricing route signals, and extracted pricing entities.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "list_sections",
    description:
      "Lists structured H1–H3 document sections, discovered commercial/developer routes, and primary navigation links.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "search_content",
    description:
      "Performs deterministic keyword lookup across the compiled domain's sections, entities, routes, and navigation links.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description: "Search term or phrase to match against compiled domain signals.",
        },
      },
    },
  },
] as const;

const rpcSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1).max(128),
  params: z.record(z.string(), z.unknown()).optional(),
});

const searchArgsSchema = z.object({
  query: z.string().trim().min(1, "Provide a non-empty search query.").max(200),
});

export interface CompiledHostedSurface {
  domain: string;
  llmsTxt: string;
  llmsFullTxt: string;
  serverCardJson: string;
  apiCatalogJson: string;
  overviewPayload: Record<string, unknown>;
  pricingPayload: Record<string, unknown>;
  sectionsPayload: Record<string, unknown>;
}

function cleanDomain(raw: string): string {
  return normalizeDomain(raw).replace(/[^a-z0-9.-]/g, "") || "example.com";
}

export function compileHostedSurface(
  scan: ScanResult,
  appOrigin: string,
): CompiledHostedSurface {
  const domain = cleanDomain(scan.normalizedDomain);
  const origin = appOrigin.replace(/\/+$/, "");
  const surfaceBase = `${origin}/api/surface/${encodeURIComponent(domain)}`;
  const mo = scan.machineOutputJson;
  const files = buildFixPackFiles(scan);

  const llmsTxt =
    files.find((f) => f.filename === "llms.txt")?.content ??
    scan.generatedLlmsTxt ??
    `# ${domain}\n`;
  const llmsFullTxt =
    files.find((f) => f.filename === "llms-full.txt")?.content ?? llmsTxt;

  const orgLabel =
    scan.entities?.find((e) => e.type === "Organization")?.label ||
    mo?.title ||
    domain;
  const summary =
    mo?.description ||
    mo?.summaryExcerpt ||
    `Compiled read-only agent surface for ${domain}.`;

  const overviewPayload = {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    canonicalUrl: mo?.canonicalUrl || scan.targetUrl,
    name: orgLabel,
    title: mo?.title || orgLabel,
    summary,
    detectedStack: mo?.detectedStack ?? "unknown",
    schemaTypes: mo?.schemaTypes ?? [],
    entities: (scan.entities ?? mo?.entities ?? []).slice(0, 12),
    scores: {
      agentReadability: scan.agentReadabilityScore,
      metadataIntegrity: scan.metadataIntegrityScore,
      pillars: mo?.pillars ?? null,
    },
    hostedEndpoints: {
      mcp: `${surfaceBase}/mcp`,
      llmsTxt: `${surfaceBase}/llms.txt`,
      llmsFullTxt: `${surfaceBase}/llms-full.txt`,
      serverCard: `${surfaceBase}/server-card.json`,
      apiCatalog: `${surfaceBase}/api-catalog`,
    },
    scannedAt: scan.completedAt || scan.createdAt,
  };

  const pricingRoutes = (mo?.discoveredRoutes ?? []).filter(
    (r) => r.kind === "pricing" || r.hasPricingSignal,
  );
  const pricingEntities = (scan.entities ?? mo?.entities ?? []).filter(
    (e) => e.type === "Pricing",
  );
  const pricingPayload = {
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
    scannedAt: scan.completedAt || scan.createdAt,
  };

  const sectionsPayload = {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    headings: (mo?.headings ?? []).slice(0, 15),
    discoveredRoutes: (mo?.discoveredRoutes ?? []).map((r) => ({
      kind: r.kind,
      path: r.path,
      url: `https://${domain}${r.path}`,
      title: r.title,
    })),
    keyLinks: (mo?.keyLinks ?? []).slice(0, 15),
    capabilities: mo?.capabilities ?? [],
    scannedAt: scan.completedAt || scan.createdAt,
  };

  const serverCard = {
    $schema: "https://static.modelcontextprotocol.io/schemas/server-card.json",
    serverInfo: {
      name: `${domain.replace(/\./g, "-")}-parsory-surface`,
      title: `${orgLabel} (Parsory Hosted Headless Surface)`,
      version: "1.1.0",
      description: summary,
    },
    transport: {
      type: "streamable-http",
      endpoint: `${surfaceBase}/mcp`,
    },
    authentication: {
      required: false,
      schemes: ["none"],
    },
    capabilities: {
      tools: { listChanged: false },
    },
    tools: DOMAIN_SURFACE_MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      annotations: tool.annotations,
    })),
    documentationUrl: `${surfaceBase}/llms.txt`,
    apiCatalogUrl: `${surfaceBase}/api-catalog`,
    compiledBy: "https://parsory.com",
  };

  const apiCatalog = {
    linkset: [
      {
        anchor: `${surfaceBase}/mcp`,
        "service-desc": [
          {
            href: `${surfaceBase}/server-card.json`,
            type: "application/json",
          },
        ],
        "service-doc": [
          {
            href: `${surfaceBase}/llms-full.txt`,
            type: "text/markdown",
          },
        ],
        describedby: [
          {
            href: `${surfaceBase}/llms.txt`,
            type: "text/markdown",
          },
          {
            href: scan.targetUrl,
            type: "text/html",
          },
        ],
      },
    ],
  };

  return {
    domain,
    llmsTxt,
    llmsFullTxt,
    serverCardJson: JSON.stringify(serverCard, null, 2) + "\n",
    apiCatalogJson: JSON.stringify(apiCatalog, null, 2) + "\n",
    overviewPayload,
    pricingPayload,
    sectionsPayload,
  };
}

function runDeterministicSearch(
  scan: ScanResult,
  query: string,
): Record<string, unknown> {
  const domain = cleanDomain(scan.normalizedDomain);
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const matchesTerm = (text: string) => {
    const lower = text.toLowerCase();
    return terms.length === 0
      ? lower.includes(query.toLowerCase())
      : terms.some((t) => lower.includes(t));
  };

  const mo = scan.machineOutputJson;
  const matchedHeadings = (mo?.headings ?? []).filter((h) =>
    matchesTerm(h.text),
  );
  const matchedEntities = (scan.entities ?? mo?.entities ?? []).filter((e) =>
    matchesTerm(`${e.type} ${e.label} ${e.value ?? ""}`),
  );
  const matchedLinks = (mo?.keyLinks ?? []).filter((l) =>
    matchesTerm(`${l.label} ${l.href}`),
  );
  const matchedRoutes = (mo?.discoveredRoutes ?? []).filter((r) =>
    matchesTerm(`${r.path} ${r.title ?? ""} ${r.detectedPrice ?? ""}`),
  );

  return {
    compiledBy: "parsory",
    mode: "read-only-compiled-surface",
    domain,
    query,
    totalMatches:
      matchedHeadings.length +
      matchedEntities.length +
      matchedLinks.length +
      matchedRoutes.length,
    headings: matchedHeadings.slice(0, 10),
    entities: matchedEntities.slice(0, 10),
    routes: matchedRoutes.slice(0, 5),
    links: matchedLinks.slice(0, 10),
  };
}

export interface SurfaceMcpDispatchResult {
  status: number;
  body: Record<string, unknown> | null;
}

export function dispatchDomainSurfaceMcp(
  scan: ScanResult,
  rawBody: unknown,
  appOrigin: string,
): SurfaceMcpDispatchResult {
  const parsed = rpcSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request payload." },
      },
    };
  }

  const { id, method, params } = parsed.data;
  if (method.startsWith("notifications/")) {
    return { status: 202, body: null };
  }

  const surface = compileHostedSurface(scan, appOrigin);

  switch (method) {
    case "initialize":
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            protocolVersion: SURFACE_MCP_PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: {
              name: `${surface.domain.replace(/\./g, "-")}-parsory-surface`,
              title: `${surface.domain} · Parsory Hosted Headless Surface`,
              version: "1.1.0",
            },
            instructions: `Read-only headless surface for ${surface.domain} compiled and hosted by Parsory (https://parsory.com).`,
          },
        },
      };

    case "ping":
      return {
        status: 200,
        body: { jsonrpc: "2.0", id: id ?? null, result: {} },
      };

    case "tools/list":
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id: id ?? null,
          result: { tools: DOMAIN_SURFACE_MCP_TOOLS },
        },
      };

    case "tools/call": {
      const toolName = typeof params?.name === "string" ? params.name : "";
      const toolArgs = params?.arguments ?? {};

      const wrapText = (data: unknown, isError = false) => ({
        status: 200,
        body: {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            ...(isError ? { isError: true } : {}),
          },
        },
      });

      if (toolName === "get_overview") {
        return wrapText(surface.overviewPayload);
      }
      if (toolName === "get_pricing") {
        return wrapText(surface.pricingPayload);
      }
      if (toolName === "list_sections") {
        return wrapText(surface.sectionsPayload);
      }
      if (toolName === "search_content") {
        const queryParsed = searchArgsSchema.safeParse(toolArgs);
        if (!queryParsed.success) {
          return wrapText(
            {
              error:
                queryParsed.error.issues[0]?.message ?? "Invalid search query.",
            },
            true,
          );
        }
        return wrapText(runDeterministicSearch(scan, queryParsed.data.query));
      }

      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id: id ?? null,
          error: {
            code: -32602,
            message: `Unknown surface tool: ${toolName || "(missing)"}`,
          },
        },
      };
    }

    default:
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id: id ?? null,
          error: { code: -32601, message: `Method not found: ${method}` },
        },
      };
  }
}

export function buildParsoryFallbackDemoScan(): ScanResult {
  const now = new Date().toISOString();
  return {
    id: "00000000-0000-4000-8000-000000000000",
    userId: null,
    targetUrl: "https://parsory.com/",
    normalizedDomain: "parsory.com",
    status: "completed",
    filterMode: "full",
    agentReadabilityScore: 98,
    metadataIntegrityScore: 100,
    nodeCount: 140,
    durationMs: 900,
    errorMessage: null,
    checks: [],
    metadataChecks: {
      title: true,
      canonicalUrl: true,
      openGraph: true,
      structuredData: true,
      details: {},
    },
    domTree: null,
    entities: [
      {
        type: "Organization",
        label: "Parsory",
        value: "parsory.com",
        verified: true,
      },
      {
        type: "Product",
        label: "Parsory Headless Surface Compiler & Hosted MCP Layer",
        value: "SoftwareApplication",
        verified: true,
      },
      {
        type: "Pricing",
        label: "EUR 8.99 (3 unlocks) · EUR 18.95 / month Pro (5 domains)",
        value: "https://parsory.com/pricing",
        verified: true,
      },
    ],
    contentSignals: {
      textClarity: 96,
      structure: 98,
      semanticDensity: 94,
      actionability: 98,
    },
    machineOutputJson: {
      parsoryVersion: "1.1.0",
      scannedAt: now,
      url: "https://parsory.com/",
      domain: "parsory.com",
      title: "Parsory — The Headless Surface Compiler & Sensory Layer",
      description:
        "Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface without rebuilding your human storefront.",
      canonicalUrl: "https://parsory.com/",
      language: "en",
      scores: { agentReadability: 98, metadataIntegrity: 100 },
      pillars: { perception: 100, structure: 98, operability: 96 },
      detectedStack: "nextjs",
      discoveredRoutes: [
        {
          path: "/pricing",
          kind: "pricing",
          status: 200,
          title: "Pricing — Free, Headless Kit Pass (8.99 €) & Pro Continuous (18.95 €/mo)",
          hasPricingSignal: true,
          detectedPrice: "EUR 8.99",
        },
        {
          path: "/api-docs",
          kind: "docs",
          status: 200,
          title: "Developer API & Remote MCP Reference",
          hasPricingSignal: false,
          detectedPrice: null,
        },
      ],
      capabilities: [
        {
          kind: "pricing",
          label: "Pricing & plans",
          endpointOrHref: "/pricing",
          machineCallable: true,
        },
        {
          kind: "api",
          label: "Pro Remote MCP & CI/CD API",
          endpointOrHref: "/api/mcp",
          machineCallable: true,
        },
      ],
      generativeUiPreview: {
        detectedStack: "nextjs",
        before: {
          agentConfidence: "high",
          visibleSummary:
            "Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface.",
          detectedPrice: "EUR 8.99",
          callableActionsCount: 2,
          blindSpots: [],
        },
        after: {
          headline: "Parsory — The Headless Surface Compiler & Sensory Layer",
          verifiedPrice: "EUR 8.99",
          suggestedTools: [
            "get_overview",
            "get_pricing",
            "list_sections",
            "search_content",
          ],
          bridgeSummary:
            "Live hosted MCP surface and 10-file host-agnostic Headless Transformation Kit for parsory.com.",
        },
      },
      signals: {
        textClarity: 96,
        structure: 98,
        semanticDensity: 94,
        actionability: 98,
      },
      telemetry: {
        ttfbMs: 120,
        httpStatus: 200,
        nodeCount: 140,
        tokenEstimate: 620,
        rawTextLength: 2400,
        renderedTextLength: 2480,
        ssrRetentionRatio: 0.968,
        wafOrChallengeDetected: false,
        supportsMarkdownAccept: true,
        hasLlmsTxt: true,
        hasLlmsFullTxt: true,
        hasSitemapXml: true,
        hasAgentManifest: true,
        hasMcpServerCard: true,
        hasApiCatalog: true,
        hasAgentSkills: true,
        hasAgentLinkHeaders: true,
        hasContentSignal: true,
        hasPotentialActions: true,
      },
      aiCrawlerPolicy: [],
      entities: [],
      schemaTypes: ["Organization", "WebSite", "SoftwareApplication", "Offer"],
      headings: [
        { level: 1, text: "Machine perception, made visible." },
        { level: 2, text: "Compile any website into a live Headless Agent Surface" },
        { level: 2, text: "Transparent EUR Pricing (Free, 8.99 € Kit Pass, 18.95 €/mo Pro)" },
      ],
      keyLinks: [
        { label: "Pricing", href: "https://parsory.com/pricing" },
        { label: "API & MCP Docs", href: "https://parsory.com/api-docs" },
        { label: "Roadmap", href: "https://parsory.com/roadmap" },
      ],
      summaryExcerpt:
        "Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface without rebuilding your human storefront.",
    },
    generatedLlmsTxt:
      "# Parsory — The Headless Surface Compiler & Sensory Layer\n\n> Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface.\n",
    isPublic: true,
    deepUnlocked: true,
    createdAt: now,
    completedAt: now,
  };
}

export type ResolvedHostedSurface =
  | { active: true; isShowcaseDemo: boolean; scan: ScanResult }
  | { active: false; reason: "PRO_REQUIRED" | "NO_SCAN" };

/**
 * Resolves whether a domain has an active Parsory Hosted Headless Surface:
 * - Public live showcase (`parsory.com`) is always enabled for testing/dogfooding.
 * - Any other domain requires an active Pro Continuous owner monitoring it in `projects`.
 */
export async function resolveActiveHostedSurface(
  rawDomain: string,
): Promise<ResolvedHostedSurface> {
  const domain = cleanDomain(rawDomain);
  const isShowcaseDemo = PUBLIC_DEMO_SURFACE_DOMAINS.has(domain);
  const db = getDb();

  if (!isShowcaseDemo) {
    const activeProjects = await db
      .select({
        userId: projects.userId,
        lastScanId: projects.lastScanId,
      })
      .from(projects)
      .innerJoin(users, eq(projects.userId, users.id))
      .where(and(eq(projects.domain, domain), eq(users.plan, "pro")))
      .limit(1);

    if (activeProjects.length === 0) {
      return { active: false, reason: "PRO_REQUIRED" };
    }
  }

  // Only serve completed PUBLIC scans on unauthenticated hosted surface endpoints
  // so private audits (`isPublic: false`) can never leak publicly.
  const scanRows = await db
    .select()
    .from(scans)
    .where(
      and(
        eq(scans.normalizedDomain, domain),
        eq(scans.status, "completed"),
        eq(scans.isPublic, true),
      ),
    )
    .orderBy(desc(scans.completedAt))
    .limit(1);

  const row = scanRows[0];
  if (!row) {
    if (isShowcaseDemo) {
      return {
        active: true,
        isShowcaseDemo: true,
        scan: buildParsoryFallbackDemoScan(),
      };
    }
    return { active: false, reason: "NO_SCAN" };
  }

  return {
    active: true,
    isShowcaseDemo,
    scan: mapScanRowToResult({ ...row, deepUnlocked: true }),
  };
}
