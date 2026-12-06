import { createHash } from "node:crypto";
import JSZip from "jszip";
import type {
  DetectedStack,
  FixPackManifestEntry,
  ScanResult,
} from "@/types/scan";

function sanitizeScrapedText(
  raw: string | null | undefined,
  maxLen = 400,
): string {
  return (raw ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeDomain(raw: string | null | undefined): string {
  const cleaned = sanitizeScrapedText(raw, 128)
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, "");
  return cleaned || "example.com";
}

function sanitizeHttpUrl(
  raw: string | null | undefined,
  fallbackDomain: string,
): string {
  const cleaned = sanitizeScrapedText(raw, 512);
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // fall back below
  }
  return `https://${fallbackDomain}/`;
}

/**
 * Serializes JSON safely for inline `<script type="application/ld+json">` embedding
 * by escaping `<`, `>`, `&`, and Unicode line separators so untrusted scraped strings
 * can never break out of `<script>` tags.
 */
export function safeJsonLdStringify(value: unknown): string {
  return (
    JSON.stringify(value, null, 2)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029") + "\n"
  );
}

function parseOfferPrice(rawPrice: string | null | undefined): {
  price: string;
  currency: string;
} | null {
  if (!rawPrice) return null;
  const cleaned = sanitizeScrapedText(rawPrice, 48);
  const numMatch = /(\d+(?:[.,]\d{1,2})?)/.exec(cleaned);
  if (!numMatch) return null;
  const numeric = numMatch[1]!.replace(",", ".");
  if (Number.isNaN(Number(numeric)) || Number(numeric) <= 0) return null;

  let currency = "EUR";
  if (/USD|\$/i.test(cleaned)) currency = "USD";
  else if (/GBP|£/i.test(cleaned)) currency = "GBP";
  else if (/CHF/i.test(cleaned)) currency = "CHF";

  return { price: numeric, currency };
}

function buildLlmsFullTxt(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const targetUrl = sanitizeHttpUrl(scan.targetUrl, domain);
  const mo = scan.machineOutputJson;
  const title = sanitizeScrapedText(mo?.title || domain, 160);
  const description = sanitizeScrapedText(
    mo?.description ||
      mo?.summaryExcerpt ||
      `Complete agent reference for ${domain}.`,
    360,
  );
  const stack = mo?.detectedStack ?? "unknown";
  const routes = mo?.discoveredRoutes ?? [];
  const capabilities = mo?.capabilities ?? [];
  const headings = mo?.headings ?? [];
  const keyLinks = mo?.keyLinks ?? [];
  const entities = scan.entities ?? mo?.entities ?? [];

  const lines: string[] = [
    `# ${title} — Complete Agent Reference (/llms-full.txt)`,
    "",
    `> ${description}`,
    "",
    "## 1. Canonical Identity",
    `- Canonical URL: ${targetUrl}`,
    `- Domain: ${domain}`,
    `- Detected Stack: ${stack}`,
    `- Schema.org Types: ${(mo?.schemaTypes ?? []).join(", ") || "Organization, WebSite, WebPage"}`,
    "",
  ];

  if (routes.length > 0) {
    lines.push("## 2. Discovered Commercial & Developer Routes");
    for (const r of routes) {
      lines.push(
        `- **${sanitizeScrapedText(r.kind, 24)}** \`${sanitizeScrapedText(r.path, 120)}\`: ${sanitizeScrapedText(r.title || r.path, 120)}${r.detectedPrice ? ` (Detected Price: ${sanitizeScrapedText(r.detectedPrice, 40)})` : ""}`,
      );
    }
    lines.push("");
  }

  if (capabilities.length > 0) {
    lines.push("## 3. Capabilities & Agent Actions");
    for (const cap of capabilities) {
      lines.push(
        `- **${sanitizeScrapedText(cap.kind, 24)}** — ${sanitizeScrapedText(cap.label, 100)}${cap.endpointOrHref ? ` (${sanitizeScrapedText(cap.endpointOrHref, 160)})` : ""}`,
      );
    }
    lines.push("");
  }

  if (headings.length > 0) {
    lines.push("## 4. Document Outline");
    for (const h of headings.slice(0, 15)) {
      lines.push(
        `- ${"#".repeat(Math.min(Math.max(1, h.level), 3))} ${sanitizeScrapedText(h.text, 160)}`,
      );
    }
    lines.push("");
  }

  if (entities.length > 0) {
    lines.push("## 5. Verified & Extracted Entities");
    for (const ent of entities.slice(0, 12)) {
      lines.push(
        `- **${sanitizeScrapedText(ent.type, 32)}**: ${sanitizeScrapedText(ent.label, 120)}${ent.value ? ` — ${sanitizeScrapedText(ent.value, 140)}` : ""}`,
      );
    }
    lines.push("");
  }

  if (keyLinks.length > 0) {
    lines.push("## 6. Primary Navigation");
    for (const link of keyLinks.slice(0, 15)) {
      lines.push(
        `- [${sanitizeScrapedText(link.label, 80)}](${sanitizeHttpUrl(link.href, domain)})`,
      );
    }
    lines.push("");
  }

  lines.push("## 7. Machine Discovery Endpoints");
  lines.push(`- Root Index: https://${domain}/llms.txt`);
  lines.push(`- MCP Server Card: https://${domain}/.well-known/mcp/server-card.json`);
  lines.push(`- API Catalog (RFC 9727): https://${domain}/.well-known/api-catalog`);
  lines.push(`- Robots & Content-Signal: https://${domain}/robots.txt`);
  lines.push(`- Sitemap: https://${domain}/sitemap.xml`);
  lines.push("");
  lines.push("<!-- Generated deterministically by Parsory (https://parsory.com) -->");
  lines.push("");

  return lines.join("\n");
}

function buildWellKnownMcpServerCard(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const mo = scan.machineOutputJson;
  const orgName = sanitizeScrapedText(
    scan.entities?.find((e) => e.type === "Organization")?.label || domain,
    120,
  );
  const description = sanitizeScrapedText(
    mo?.description ||
      mo?.summaryExcerpt ||
      `Read-only Model Context Protocol server card for ${domain}.`,
    300,
  );
  const suggestedTools =
    mo?.generativeUiPreview?.after.suggestedTools ?? [
      "get_product_overview",
      "list_key_sections",
    ];

  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/server-card.json",
    serverInfo: {
      name: domain.replace(/\./g, "-"),
      title: orgName,
      version: "1.0.0",
      description,
    },
    transport: {
      type: "streamable-http",
      endpoint: `https://${domain}/api/mcp`,
    },
    authentication: {
      required: false,
      schemes: ["none"],
    },
    capabilities: {
      tools: { listChanged: false },
      resources: { listChanged: false },
    },
    tools: suggestedTools.map((toolName) => ({
      name: sanitizeScrapedText(toolName, 64),
      description: `Read-only structured ${sanitizeScrapedText(toolName.replace(/_/g, " "), 80)} for ${orgName}.`,
      annotations: { readOnlyHint: true },
    })),
    documentationUrl: `https://${domain}/llms.txt`,
    apiCatalogUrl: `https://${domain}/.well-known/api-catalog`,
  };

  return JSON.stringify(card, null, 2) + "\n";
}

function buildWellKnownApiCatalog(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const targetUrl = sanitizeHttpUrl(scan.targetUrl, domain);
  const docsRoute = scan.machineOutputJson?.discoveredRoutes?.find(
    (r) => r.kind === "docs",
  );
  const docsUrl = docsRoute
    ? `https://${domain}${sanitizeScrapedText(docsRoute.path, 120)}`
    : `https://${domain}/llms.txt`;

  const linkset = {
    linkset: [
      {
        anchor: `https://${domain}/api/mcp`,
        "service-desc": [
          {
            href: `https://${domain}/.well-known/mcp/server-card.json`,
            type: "application/json",
          },
        ],
        "service-doc": [
          {
            href: docsUrl,
            type: docsRoute ? "text/html" : "text/markdown",
          },
        ],
        describedby: [
          {
            href: `https://${domain}/llms.txt`,
            type: "text/markdown",
          },
          {
            href: targetUrl,
            type: "text/html",
          },
        ],
      },
    ],
  };

  return JSON.stringify(linkset, null, 2) + "\n";
}

function buildMcpServerStarter(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const targetUrl = sanitizeHttpUrl(scan.targetUrl, domain);
  const mo = scan.machineOutputJson;
  const orgName = sanitizeScrapedText(
    scan.entities?.find((e) => e.type === "Organization")?.label || domain,
    120,
  );
  const summary = sanitizeScrapedText(
    mo?.description || mo?.summaryExcerpt || `Structured overview for ${domain}.`,
    320,
  );
  const detectedPrice = sanitizeScrapedText(
    mo?.generativeUiPreview?.after.verifiedPrice ??
      mo?.generativeUiPreview?.before.detectedPrice ??
      "",
    64,
  );
  const sections = (mo?.headings ?? [])
    .slice(0, 12)
    .map((h) => ({
      level: h.level,
      text: sanitizeScrapedText(h.text, 140),
    }));
  const routes = (mo?.discoveredRoutes ?? []).map((r) => ({
    kind: sanitizeScrapedText(r.kind, 24),
    path: sanitizeScrapedText(r.path, 120),
    title: sanitizeScrapedText(r.title || r.path, 120),
    detectedPrice: r.detectedPrice ? sanitizeScrapedText(r.detectedPrice, 48) : null,
  }));

  // SECURITY: Every untrusted scraped value is serialized strictly via JSON.stringify.
  const siteConfigLiteral = JSON.stringify(
    {
      domain,
      canonicalUrl: targetUrl,
      name: orgName,
      summary,
      detectedPrice: detectedPrice || null,
      llmsTxtUrl: `https://${domain}/llms.txt`,
      routes,
      sections,
    },
    null,
    2,
  );

  return `/**
 * Parsory Host-Agnostic Read-Only MCP Server Starter
 * Install: npm install @modelcontextprotocol/sdk zod
 * Deploy anywhere (Next.js Route Handler, Express, Fastify, Node, or Edge).
 * Leaves your existing human storefront completely untouched.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const SITE_DATA = ${siteConfigLiteral} as const;

export function createSiteMcpServer(): McpServer {
  const server = new McpServer({
    name: SITE_DATA.domain.replace(/\\./g, "-"),
    version: "1.0.0",
  });

  server.tool(
    "get_product_overview",
    "Returns verified product identity, summary, canonical URL, and llms.txt index.",
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              name: SITE_DATA.name,
              domain: SITE_DATA.domain,
              canonicalUrl: SITE_DATA.canonicalUrl,
              summary: SITE_DATA.summary,
              llmsTxtUrl: SITE_DATA.llmsTxtUrl,
            },
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.tool(
    "get_pricing_plans",
    "Returns verified pricing signals and discovered commercial routes.",
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              domain: SITE_DATA.domain,
              detectedPrice: SITE_DATA.detectedPrice,
              pricingRoutes: SITE_DATA.routes.filter((r) => r.kind === "pricing"),
            },
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.tool(
    "list_key_sections",
    "Lists primary document sections and discovered routes for rapid agent grounding.",
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              domain: SITE_DATA.domain,
              sections: SITE_DATA.sections,
              routes: SITE_DATA.routes,
            },
            null,
            2,
          ),
        },
      ],
    }),
  );

  return server;
}
`;
}

function buildMarkdownMiddleware(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const stack: DetectedStack = scan.machineOutputJson?.detectedStack ?? "unknown";
  const linkHeaderLiteral = JSON.stringify(
    [
      `</.well-known/api-catalog>; rel="api-catalog"`,
      `</.well-known/mcp/server-card.json>; rel="https://modelcontextprotocol.io/rel/server-card"`,
      `</llms.txt>; rel="describedby"; type="text/markdown"`,
    ].join(", "),
  );

  if (stack === "nextjs") {
    return `/**
 * Parsory Drop-In Next.js 16 Agent Negotiation Proxy (src/proxy.ts)
 * - Serves /llms.txt as text/markdown when AI agents send Accept: text/markdown on "/"
 * - Attaches RFC 8288 Link discovery headers (api-catalog, mcp server-card, llms.txt)
 * - Zero impact on human browser visitors (Accept: text/html)
 */
import { NextResponse, type NextRequest } from "next/server";

const AGENT_LINK_HEADER = ${linkHeaderLiteral};

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  const wantsMarkdown =
    accept.includes("text/markdown") && !accept.includes("text/html");

  if (wantsMarkdown && pathname === "/") {
    const res = NextResponse.rewrite(new URL("/llms.txt", request.url));
    res.headers.set("Content-Type", "text/markdown; charset=utf-8");
    res.headers.set("Vary", "Accept");
    res.headers.set("Link", AGENT_LINK_HEADER);
    return res;
  }

  const res = NextResponse.next();
  if (pathname === "/") {
    res.headers.append("Link", AGENT_LINK_HEADER);
    res.headers.append("Vary", "Accept");
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
`;
  }

  const originLiteral = JSON.stringify(`https://${domain}`);

  return `/**
 * Parsory Host-Agnostic Edge / Node Middleware (${stack})
 * - Compatible with Vercel Edge, Netlify Edge, Cloudflare Workers, Deno, or Node fetch handlers
 * - Serves /llms.txt as text/markdown on Accept: text/markdown without touching human HTML
 * - Adds RFC 8288 Link headers for agent discovery
 */
const SITE_ORIGIN = ${originLiteral};
const AGENT_LINK_HEADER = ${linkHeaderLiteral};

export async function handleAgentNegotiation(
  request: Request,
  next: () => Promise<Response>,
): Promise<Response> {
  const url = new URL(request.url);
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  const wantsMarkdown =
    accept.includes("text/markdown") && !accept.includes("text/html");

  if (wantsMarkdown && url.pathname === "/") {
    const llmsRes = await fetch(new URL("/llms.txt", SITE_ORIGIN));
    if (llmsRes.ok) {
      return new Response(await llmsRes.text(), {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          Vary: "Accept",
          Link: AGENT_LINK_HEADER,
        },
      });
    }
  }

  const response = await next();
  if (url.pathname === "/") {
    const headers = new Headers(response.headers);
    headers.append("Link", AGENT_LINK_HEADER);
    headers.append("Vary", "Accept");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
}
`;
}

function buildSchemaJsonLd(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const orgName = sanitizeScrapedText(
    scan.entities?.find((e) => e.type === "Organization")?.label || domain,
    120,
  );
  const productName = sanitizeScrapedText(
    scan.entities?.find((e) => e.type === "Product")?.label ||
      scan.machineOutputJson?.title ||
      orgName,
    160,
  );
  const description = sanitizeScrapedText(
    scan.machineOutputJson?.description ||
      scan.machineOutputJson?.summaryExcerpt ||
      `${orgName} official website.`,
    320,
  );
  const targetUrl = sanitizeHttpUrl(scan.targetUrl, domain);
  const capabilities = scan.machineOutputJson?.capabilities ?? [];
  const hasSearch = capabilities.some((c) => c.kind === "search");
  const offer = parseOfferPrice(
    scan.machineOutputJson?.generativeUiPreview?.after.verifiedPrice ??
      scan.machineOutputJson?.generativeUiPreview?.before.detectedPrice,
  );

  const webSiteNode: Record<string, unknown> = {
    "@type": "WebSite",
    "@id": `https://${domain}/#website`,
    url: `https://${domain}`,
    name: orgName,
    publisher: { "@id": `https://${domain}/#organization` },
  };
  if (hasSearch) {
    webSiteNode["potentialAction"] = {
      "@type": "SearchAction",
      target: `https://${domain}/?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    };
  }

  const graphNodes: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      "@id": `https://${domain}/#organization`,
      name: orgName,
      url: `https://${domain}`,
    },
    webSiteNode,
    {
      "@type": "WebPage",
      "@id": `${targetUrl}#webpage`,
      url: targetUrl,
      name: productName,
      description,
      isPartOf: { "@id": `https://${domain}/#website` },
    },
  ];

  if (offer) {
    graphNodes.push({
      "@type": "Product",
      "@id": `https://${domain}/#product`,
      name: productName,
      description,
      brand: { "@id": `https://${domain}/#organization` },
      offers: {
        "@type": "Offer",
        price: offer.price,
        priceCurrency: offer.currency,
        availability: "https://schema.org/InStock",
        url: targetUrl,
      },
    });
  }

  return safeJsonLdStringify({
    "@context": "https://schema.org",
    "@graph": graphNodes,
  });
}

function buildRobotsAiPatch(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  return `# Parsory Host-Agnostic AI-Agent robots.txt Patch for ${domain}
# Review existing rules before merging into https://${domain}/robots.txt

User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: https://${domain}/sitemap.xml
`;
}

function stackInstallNotes(stack: DetectedStack): string {
  switch (stack) {
    case "nextjs":
      return "Place static files in `public/` (`public/llms.txt`, `public/llms-full.txt`, `public/.well-known/mcp/server-card.json`, `public/.well-known/api-catalog`), wire `markdown-middleware.ts` into `src/proxy.ts` (Next.js 16), and mount `mcp-server-starter.ts` at `src/app/api/mcp/route.ts`.";
    case "shopify":
      return "Keep your Shopify theme visual UI untouched: paste `schema-org.jsonld` into `theme.liquid` `<head>`, serve `llms.txt` / `.well-known/*` via Shopify App Proxy or edge worker (`markdown-middleware.ts`), and deploy `mcp-server-starter.ts` on your companion Node/Edge service.";
    case "wordpress":
      return "Keep your WordPress theme untouched: upload `llms.txt`, `llms-full.txt`, and `.well-known/*` to your web root, inject `schema-org.jsonld` via `wp_head`, merge `robots-ai-patch.txt` into `robots.txt`, and attach RFC 8288 `Link` headers via `.htaccess`/Nginx.";
    case "astro":
      return "Drop static files into `public/`, add `schema-org.jsonld` to your base Astro Layout `<head>`, and integrate `markdown-middleware.ts` into `src/middleware.ts`.";
    case "react-spa":
      return "CRITICAL: Your site currently ships a client-only SPA shell. Pre-render (SSR/SSG) your primary marketing & pricing copy or add a server-rendered route layer alongside these drop-in headless files so HTTP-only AI agents stop receiving an empty `<div id=\"root\"></div>`.";
    default:
      return "Place `llms.txt`, `llms-full.txt`, `.well-known/mcp/server-card.json`, and `.well-known/api-catalog` at your static web root, embed `schema-org.jsonld` in `<head>`, and wire `markdown-middleware.ts` into your reverse proxy or edge layer.";
  }
}

function buildAiIdeFixPrompt(scan: ScanResult): string {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const targetUrl = sanitizeHttpUrl(scan.targetUrl, domain);
  const mo = scan.machineOutputJson;
  const stack: DetectedStack = mo?.detectedStack ?? "unknown";
  const pillars = mo?.pillars;
  const failedOrWarn = (scan.checks ?? []).filter((c) => c.status !== "pass");
  const passed = (scan.checks ?? []).filter((c) => c.status === "pass");

  const lines: string[] = [
    `# Parsory Headless Transformation Prompt for ${domain}`,
    "",
    `> Paste this prompt into Cursor, Claude Code, Antigravity, or VS Code Copilot to make **${targetUrl}** Agent-Ready across open web standards — **without changing your existing human visual storefront**.`,
    "",
    "## Current Parsory Telemetry",
    `- **Target URL**: ${targetUrl}`,
    `- **Detected Stack**: \`${stack}\``,
    `- **Agent Readability Score**: ${scan.agentReadabilityScore ?? 0}/100`,
    `- **Metadata Integrity Score**: ${scan.metadataIntegrityScore ?? 0}/100`,
  ];

  if (pillars) {
    lines.push(
      `- **3-Pillar Breakdown**: Perception ${pillars.perception}/100 · Structure ${pillars.structure}/100 · Operability ${pillars.operability}/100`,
    );
  }

  lines.push(`- **DOM Node Count**: ${scan.nodeCount ?? 0}`);
  lines.push(`- **Passing Checks**: ${passed.length}/${scan.checks?.length ?? 10}`);
  lines.push("");
  lines.push(`## Stack-Specific Installation (${stack})`);
  lines.push(stackInstallNotes(stack));
  lines.push("");
  lines.push("## Actionable Fixes Required");
  lines.push("");

  if (failedOrWarn.length === 0) {
    lines.push(
      "All 10 deterministic checks passed! Keep your `/llms.txt`, MCP Server Card, Schema.org JSON-LD, and SSR output synchronized on every release.",
    );
  } else {
    failedOrWarn.forEach((check, idx) => {
      lines.push(
        `### ${idx + 1}. [${check.status.toUpperCase()}] ${sanitizeScrapedText(check.label, 140)} (${check.score}/${check.maxScore} pts)`,
      );
      lines.push(`- **Finding**: ${sanitizeScrapedText(check.summary, 400)}`);
      lines.push(`- **Required Fix**: ${sanitizeScrapedText(check.fixHint, 400)}`);
      lines.push("");
    });
  }

  lines.push("## Included Drop-In Files (10-File Host-Agnostic Kit)");
  lines.push(`1. \`llms.txt\` — Root agent index at \`https://${domain}/llms.txt\`.`);
  lines.push(`2. \`llms-full.txt\` — Complete structured context at \`https://${domain}/llms-full.txt\`.`);
  lines.push(`3. \`well-known-mcp-server-card.json\` — Deploy at \`/.well-known/mcp/server-card.json\`.`);
  lines.push(`4. \`well-known-api-catalog.json\` — Deploy at \`/.well-known/api-catalog\` (\`application/linkset+json\`).`);
  lines.push(`5. \`mcp-server-starter.ts\` — Read-only MCP tools starter (\`@modelcontextprotocol/sdk\`).`);
  lines.push(`6. \`markdown-middleware.ts\` — \`Accept: text/markdown\` + RFC 8288 \`Link\` headers middleware.`);
  lines.push(`7. \`schema-org.jsonld\` — XSS-safe JSON-LD \`@graph\` for \`<head>\`.`);
  lines.push(`8. \`robots-ai-patch.txt\` — AI crawler Allow rules + \`Content-Signal\` policy.`);
  lines.push(`9. \`AI_IDE_FIX_PROMPT.md\` — This architecture prompt.`);
  lines.push(`10. \`MANIFEST.sha256\` — SHA-256 checksums for integrity verification.`);
  lines.push("");
  lines.push("## Verification Commands (Run After Deploying to Staging)");
  lines.push("```bash");
  lines.push(`curl -sI -H "Accept: text/markdown" https://${domain}/ | grep -iE "content-type|link|vary"`);
  lines.push(`curl -sf https://${domain}/llms.txt | head -n 10`);
  lines.push(`curl -sf https://${domain}/.well-known/mcp/server-card.json | head -n 20`);
  lines.push(`curl -sf https://${domain}/.well-known/api-catalog | head -n 20`);
  lines.push("```");
  lines.push("");
  lines.push(
    `Review every file in staging before production rollout, then re-scan **${targetUrl}** on https://parsory.com.`,
  );
  lines.push("");

  return lines.join("\n");
}

export interface GeneratedFixPackFile {
  filename: string;
  purpose: string;
  content: string;
}

export function buildFixPackFiles(scan: ScanResult): GeneratedFixPackFile[] {
  const domain = sanitizeDomain(scan.normalizedDomain);
  const targetUrl = sanitizeHttpUrl(scan.targetUrl, domain);
  const llmsContent =
    scan.generatedLlmsTxt || `# ${domain}\n\n> Agent index for ${targetUrl}\n`;

  const coreFiles: GeneratedFixPackFile[] = [
    {
      filename: "llms.txt",
      purpose: "Machine-readable Markdown root manifest for AI agents",
      content: llmsContent,
    },
    {
      filename: "llms-full.txt",
      purpose: "Complete structured Markdown reference (outline, entities & routes)",
      content: buildLlmsFullTxt(scan),
    },
    {
      filename: "well-known-mcp-server-card.json",
      purpose: "SEP-1649 /.well-known/mcp/server-card.json discovery manifest",
      content: buildWellKnownMcpServerCard(scan),
    },
    {
      filename: "well-known-api-catalog.json",
      purpose: "RFC 9727 /.well-known/api-catalog linkset+json index",
      content: buildWellKnownApiCatalog(scan),
    },
    {
      filename: "mcp-server-starter.ts",
      purpose: "Injection-safe TypeScript starter exposing read-only MCP tools",
      content: buildMcpServerStarter(scan),
    },
    {
      filename: "markdown-middleware.ts",
      purpose: "Stack-aware Accept: text/markdown + RFC 8288 Link header middleware",
      content: buildMarkdownMiddleware(scan),
    },
    {
      filename: "schema-org.jsonld",
      purpose: "Sanitized Schema.org Organization, WebSite, WebPage & Offer graph",
      content: buildSchemaJsonLd(scan),
    },
    {
      filename: "robots-ai-patch.txt",
      purpose: "Explicit AI crawler Allow rules + Content-Signal policy",
      content: buildRobotsAiPatch(scan),
    },
    {
      filename: "AI_IDE_FIX_PROMPT.md",
      purpose: "Stack-aware architect prompt for Cursor, Claude Code & Copilot",
      content: buildAiIdeFixPrompt(scan),
    },
  ];

  const manifestLines = coreFiles.map((file) => {
    const digest = createHash("sha256")
      .update(file.content, "utf8")
      .digest("hex");
    return `${digest}  ${file.filename}`;
  });

  coreFiles.push({
    filename: "MANIFEST.sha256",
    purpose: "SHA-256 integrity checksums for tamper verification",
    content: manifestLines.join("\n") + "\n",
  });

  return coreFiles;
}

export const buildHeadlessKitFiles = buildFixPackFiles;

export function computeFixPackManifest(
  scan: ScanResult,
): FixPackManifestEntry[] {
  return buildFixPackFiles(scan).map((file) => ({
    filename: file.filename,
    purpose: file.purpose,
    bytes: Buffer.byteLength(file.content, "utf8"),
  }));
}

export const computeKitManifest = computeFixPackManifest;

export async function generateFixPackZip(scan: ScanResult): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const safeDomain = sanitizeDomain(scan.normalizedDomain);
  const zip = new JSZip();

  for (const file of buildFixPackFiles(scan)) {
    zip.file(file.filename, file.content);
  }

  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    filename: `parsory-headless-kit-${safeDomain}.zip`,
    buffer,
  };
}
