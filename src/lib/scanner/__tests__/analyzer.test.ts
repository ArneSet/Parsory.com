import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { analyzeScannedDocument, detectStack } from "../analyzer";
import { renderParsoryBadgeSvg } from "../badge";
import { buildSemanticDomTree } from "../dom-tree";
import { extractAgentLinkRelations } from "../engine";
import { buildHeadlessKitFiles, generateFixPackZip } from "../fix-pack";
import {
  evaluateRobotsAiPolicies,
  parseContentSignalPolicy,
} from "../robots-parser";
import type { ParseStageOutput, PerceiveStageOutput } from "../types";
import type { ScanResult } from "@/types/scan";

const RICH_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Parsory — The Sensory Layer for the Agentic Web</title>
  <meta name="description" content="Machine perception, made visible. See how AI agents parse, perceive, and understand any website in seconds." />
  <link rel="canonical" href="https://example.com/" />
  <meta property="og:title" content="Parsory — Agentic Web Scanner" />
  <meta property="og:description" content="See how AI agents perceive and understand your website." />
  <meta property="og:image" content="https://example.com/og.png" />
  <meta property="og:site_name" content="Example Corp" />
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", "name": "Example Corp", "url": "https://example.com" },
        { "@type": "Product", "name": "Example Sensor Pro", "offers": { "@type": "Offer", "price": "19", "priceCurrency": "EUR" } }
      ]
    }
  </script>
</head>
<body>
  <header class="site-header">
    <nav class="primary-nav">
      <a href="/features">Features</a>
      <a href="/pricing">Pricing</a>
      <a href="/docs">Documentation</a>
    </nav>
  </header>
  <main class="main-stage">
    <section class="hero">
      <h1>Machine perception, made visible.</h1>
      <p>Parsory helps engineering teams inspect how LLMs and AI agents crawl, parse, structure, and extract signals from modern web applications. Plans start from Free to Pro at €19/mo.</p>
      <button type="button">Scan Website</button>
    </section>
    <section class="features">
      <h2>Deterministic Perception Pipeline</h2>
      <p>Verify robots.txt rules, llms.txt manifests, Schema.org JSON-LD graphs, and server-side rendering fidelity in seconds.</p>
    </section>
    <section class="pricing">
      <h2>Transparent Pricing</h2>
      <p>Free instant scans and €19 Fix-Pack ZIP bundles with ready-to-deploy llms.txt files.</p>
    </section>
  </main>
  <footer class="site-footer">
    <a href="/privacy">Privacy Policy</a>
  </footer>
</body>
</html>`;

describe("Robots.txt AI Bot Policy Parser", () => {
  it("evaluates specific AI crawler blocks and wildcards deterministically", () => {
    const robots = `
User-agent: *
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Allow: /
`;
    const policies = evaluateRobotsAiPolicies(robots, "/");
    const gpt = policies.find((p) => p.bot === "GPTBot");
    const claude = policies.find((p) => p.bot === "ClaudeBot");
    const perplexity = policies.find((p) => p.bot === "PerplexityBot");

    expect(gpt?.allowed).toBe(false);
    expect(claude?.allowed).toBe(true);
    expect(perplexity?.allowed).toBe(true);
  });

  it("parses Content-Signal policies and RFC 8288 agent Link headers deterministically", () => {
    const cs = parseContentSignalPolicy(
      "User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\n",
    );
    expect(cs.present).toBe(true);
    expect(cs.search).toBe("yes");
    expect(cs.aiInput).toBe("yes");
    expect(cs.aiTrain).toBe("no");

    const rels = extractAgentLinkRelations(
      '</.well-known/api-catalog>; title="API, Catalog"; rel="api-catalog", <https://example.com/a,b/llms.txt>; rel="describedby", </style.css>; rel="stylesheet"',
    );
    expect(rels).toContain("api-catalog");
    expect(rels).toContain("describedby");
    expect(rels).not.toContain("stylesheet");
  });
});

describe("DOM Structure Map Builder", () => {
  it("builds a clean semantic DOM tree with selectors and node counts", () => {
    const { domTree, totalNodes } = buildSemanticDomTree(RICH_HTML);
    expect(totalNodes).toBeGreaterThan(20);
    expect(domTree.tag).toBe("html");
    const body = domTree.children.find((c) => c.tag === "body");
    expect(body).toBeDefined();
    const main = body?.children.find((c) => c.tag === "main");
    expect(main?.selector).toBe("main.main-stage");
    expect(main?.children.some((c) => c.selector === "section.hero")).toBe(true);
    expect(main?.children.some((c) => c.selector === "section.pricing")).toBe(true);
  });
});

describe("Deterministic Analyzer, Fix-Pack ZIP & Badge SVG", () => {
  it("scores a well-structured agent-ready site cleanly across 10 checks", async () => {
    const { domTree, totalNodes } = buildSemanticDomTree(RICH_HTML);
    const parseData: ParseStageOutput = {
      requestedUrl: "https://example.com/",
      finalUrl: "https://example.com/",
      normalizedDomain: "example.com",
      httpStatus: 200,
      ttfbMs: 180,
      responseHeaders: { "content-type": "text/html; charset=utf-8" },
      rawHtml: RICH_HTML,
      rawTextLength: 420,
      wafOrChallengeDetected: false,
      supportsMarkdownAccept: true,
      xRobotsTag: null,
      robotsTxt: "User-agent: *\nAllow: /\n",
      robotsPolicies: evaluateRobotsAiPolicies("User-agent: *\nAllow: /\n", "/"),
      llmsTxt: "# Example Corp\n\n> Official agent index for Example Corp.\n\n- [Docs](https://example.com/docs)\n",
      hasLlmsFullTxt: true,
      hasSitemapXml: true,
      hasMcpManifest: true,
      hasOpenApiSpec: false,
    };

    const perceiveData: PerceiveStageOutput = {
      renderedHtml: RICH_HTML,
      renderedText:
        "Machine perception, made visible. Parsory helps engineering teams inspect how LLMs and AI agents crawl, parse, structure, and extract signals from modern web applications. Plans start from Free to Pro at €19/mo. Deterministic Perception Pipeline. Transparent Pricing.",
      renderedTextLength: 420,
      nodeCount: totalNodes,
      domTree,
      playwrightFallbackUsed: false,
      blockedSubrequests: 0,
    };

    const output = analyzeScannedDocument(parseData, perceiveData);
    expect(output.checks).toHaveLength(10);
    expect(output.checks.reduce((s, c) => s + c.maxScore, 0)).toBe(100);
    expect(output.agentReadabilityScore).toBeGreaterThanOrEqual(88);
    expect(output.metadataIntegrityScore).toBeGreaterThanOrEqual(90);
    expect(output.metadataChecks.title).toBe(true);
    expect(output.metadataChecks.canonicalUrl).toBe(true);
    expect(output.metadataChecks.openGraph).toBe(true);
    expect(output.metadataChecks.structuredData).toBe(true);
    expect(output.entities.some((e) => e.type === "Organization")).toBe(true);
    expect(output.entities.some((e) => e.type === "Product")).toBe(true);
    expect(output.entities.some((e) => e.type === "Schema")).toBe(true);
    expect(output.generatedLlmsTxt).toContain("# Parsory — The Sensory Layer for the Agentic Web");

    // Verify Fix-Pack ZIP contains all 4 required artifacts
    const fakeScan: ScanResult = {
      id: "00000000-0000-0000-0000-000000000001",
      userId: null,
      targetUrl: "https://example.com/",
      normalizedDomain: "example.com",
      status: "completed",
      filterMode: "full",
      agentReadabilityScore: output.agentReadabilityScore,
      metadataIntegrityScore: output.metadataIntegrityScore,
      nodeCount: totalNodes,
      durationMs: 1200,
      errorMessage: null,
      checks: output.checks,
      metadataChecks: output.metadataChecks,
      domTree,
      entities: output.entities,
      contentSignals: output.contentSignals,
      machineOutputJson: output.machineOutputJson,
      generatedLlmsTxt: output.generatedLlmsTxt,
      isPublic: true,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    const { filename, buffer } = await generateFixPackZip(fakeScan);
    expect(filename).toBe("parsory-headless-kit-example.com.zip");

    const loaded = await JSZip.loadAsync(buffer);
    const expectedFiles = [
      "llms.txt",
      "llms-full.txt",
      "well-known-mcp-server-card.json",
      "well-known-api-catalog.json",
      "mcp-server-starter.ts",
      "markdown-middleware.ts",
      "schema-org.jsonld",
      "robots-ai-patch.txt",
      "AI_IDE_FIX_PROMPT.md",
      "MANIFEST.sha256",
    ];
    for (const f of expectedFiles) {
      expect(loaded.file(f), `missing ${f}`).toBeTruthy();
    }

    // Verify 3-pillar scores, open protocols & generativeUiPreview
    expect(output.machineOutputJson.pillars?.perception).toBeGreaterThanOrEqual(85);
    expect(output.machineOutputJson.pillars?.structure).toBeGreaterThanOrEqual(85);
    expect(output.machineOutputJson.pillars?.operability).toBeGreaterThanOrEqual(65);
    expect(output.machineOutputJson.generativeUiPreview?.after.suggestedTools.length).toBeGreaterThanOrEqual(2);
  });

  it("prevents code injection in generated MCP TypeScript & JSON-LD from hostile scraped strings", () => {
    const hostilePayload = 'Evil "; process.exit(1); // </script><script>alert(1)</script>';
    const fakeHostileScan: ScanResult = {
      id: "00000000-0000-0000-0000-000000000099",
      userId: null,
      targetUrl: "https://hostile.example.com/",
      normalizedDomain: "hostile.example.com",
      status: "completed",
      filterMode: "full",
      agentReadabilityScore: 40,
      metadataIntegrityScore: 40,
      nodeCount: 25,
      durationMs: 500,
      errorMessage: null,
      checks: [],
      metadataChecks: null,
      domTree: null,
      entities: [{ type: "Organization", label: hostilePayload, verified: false }],
      contentSignals: null,
      machineOutputJson: {
        parsoryVersion: "1.1.0",
        scannedAt: new Date().toISOString(),
        url: "https://hostile.example.com/",
        domain: "hostile.example.com",
        title: hostilePayload,
        description: hostilePayload,
        canonicalUrl: null,
        language: "en",
        scores: { agentReadability: 40, metadataIntegrity: 40 },
        detectedStack: "nextjs",
        signals: { textClarity: 50, structure: 50, semanticDensity: 50, actionability: 50 },
        telemetry: {
          ttfbMs: 200,
          httpStatus: 200,
          nodeCount: 25,
          tokenEstimate: 100,
          rawTextLength: 400,
          renderedTextLength: 400,
          ssrRetentionRatio: 1,
          wafOrChallengeDetected: false,
          supportsMarkdownAccept: false,
          hasLlmsTxt: false,
          hasLlmsFullTxt: false,
          hasSitemapXml: false,
          hasAgentManifest: false,
        },
        aiCrawlerPolicy: [],
        entities: [],
        schemaTypes: [],
        headings: [{ level: 1, text: hostilePayload }],
        keyLinks: [],
        summaryExcerpt: hostilePayload,
      },
      generatedLlmsTxt: "# Hostile\n",
      isPublic: true,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    const files = buildHeadlessKitFiles(fakeHostileScan);
    expect(files).toHaveLength(10);

    const mcpTs = files.find((f) => f.filename === "mcp-server-starter.ts")?.content ?? "";
    const middlewareTs = files.find((f) => f.filename === "markdown-middleware.ts")?.content ?? "";
    const jsonLd = files.find((f) => f.filename === "schema-org.jsonld")?.content ?? "";

    // Quotes inside hostile string MUST be JSON-escaped so it cannot break out of SITE_DATA literal
    expect(mcpTs).toContain('\\"');
    expect(mcpTs).not.toContain('\nprocess.exit(1)');
    expect(middlewareTs).toContain("NextResponse");
    expect(jsonLd).not.toContain("</script>");
    expect(jsonLd).toContain("\\u003c/script\\u003e");
  });

  it("removes artificial Check #9 score inflation and detects stacks deterministically", () => {
    expect(detectStack('<html><body><div id="__NEXT_DATA__"></div></body></html>', "", 0.9)).toBe("nextjs");
    expect(detectStack('<html><body><div id="root"></div></body></html>', "<main>Loaded</main>", 0.05)).toBe("react-spa");
    expect(detectStack('<script src="https://cdn.shopify.com/app.js"></script>', "", 0.9)).toBe("shopify");

    const { domTree, totalNodes } = buildSemanticDomTree(RICH_HTML);
    const sitemapOnlyParse: ParseStageOutput = {
      requestedUrl: "https://plain.example.com/",
      finalUrl: "https://plain.example.com/",
      normalizedDomain: "plain.example.com",
      httpStatus: 200,
      ttfbMs: 150,
      responseHeaders: {},
      rawHtml: RICH_HTML,
      rawTextLength: 420,
      wafOrChallengeDetected: false,
      supportsMarkdownAccept: false,
      xRobotsTag: null,
      robotsTxt: "User-agent: *\nAllow: /\n",
      robotsPolicies: evaluateRobotsAiPolicies("User-agent: *\nAllow: /\n", "/"),
      llmsTxt: null,
      hasLlmsFullTxt: false,
      hasSitemapXml: true,
      hasMcpManifest: false,
      hasOpenApiSpec: false,
    };
    const perceiveData: PerceiveStageOutput = {
      renderedHtml: RICH_HTML,
      renderedText: "Hydrated content.",
      renderedTextLength: 420,
      nodeCount: totalNodes,
      domTree,
      playwrightFallbackUsed: false,
      blockedSubrequests: 0,
    };

    const output = analyzeScannedDocument(sitemapOnlyParse, perceiveData);
    const check9 = output.checks.find((c) => c.id === "agent_discovery_files");
    // Only sitemap.xml present -> strictly 2/6 (fail), no artificial +1 bonus!
    expect(check9?.score).toBe(2);
    expect(check9?.status).toBe("fail");
  });

  it("detects CSR empty-root traps when raw HTTP has near-zero text compared to hydrated DOM", () => {
    const emptyShell = `<html><head><title>SPA</title></head><body><div id="root"></div></body></html>`;
    const { domTree, totalNodes } = buildSemanticDomTree(RICH_HTML);

    const parseData: ParseStageOutput = {
      requestedUrl: "https://spa.example.com/",
      finalUrl: "https://spa.example.com/",
      normalizedDomain: "spa.example.com",
      httpStatus: 200,
      ttfbMs: 320,
      responseHeaders: {},
      rawHtml: emptyShell,
      rawTextLength: 0,
      wafOrChallengeDetected: false,
      supportsMarkdownAccept: false,
      xRobotsTag: null,
      robotsTxt: null,
      robotsPolicies: evaluateRobotsAiPolicies(null, "/"),
      llmsTxt: null,
      hasLlmsFullTxt: false,
      hasSitemapXml: false,
      hasMcpManifest: false,
      hasOpenApiSpec: false,
    };

    const perceiveData: PerceiveStageOutput = {
      renderedHtml: RICH_HTML,
      renderedText: "Hydrated content with lots of product copy and pricing details.".repeat(10),
      renderedTextLength: 630,
      nodeCount: totalNodes,
      domTree,
      playwrightFallbackUsed: false,
      blockedSubrequests: 0,
    };

    const output = analyzeScannedDocument(parseData, perceiveData);
    const ssrCheck = output.checks.find((c) => c.id === "ssr_hydration_gap");
    expect(ssrCheck?.status).toBe("fail");
    expect(ssrCheck?.score).toBeLessThanOrEqual(3);

    const schemaCheck = output.checks.find((c) => c.id === "structured_data_jsonld");
    expect(schemaCheck?.fixHint).not.toMatch(/Fix-Pack/i);
  });

  it("never interpolates literal 'unknown' stack labels into generativeUiPreview prose", () => {
    const unknownHtml = `<html><head><title>Plain</title></head><body><main>Short</main></body></html>`;
    const { domTree, totalNodes } = buildSemanticDomTree(unknownHtml);

    const parseData: ParseStageOutput = {
      requestedUrl: "https://mystery.example.com/",
      finalUrl: "https://mystery.example.com/",
      normalizedDomain: "mystery.example.com",
      httpStatus: 200,
      ttfbMs: 180,
      responseHeaders: {},
      rawHtml: unknownHtml,
      rawTextLength: 5,
      wafOrChallengeDetected: false,
      supportsMarkdownAccept: false,
      xRobotsTag: null,
      robotsTxt: null,
      robotsPolicies: evaluateRobotsAiPolicies(null, "/"),
      llmsTxt: null,
      hasLlmsFullTxt: false,
      hasSitemapXml: false,
      hasMcpManifest: false,
      hasOpenApiSpec: false,
    };
    const perceiveData: PerceiveStageOutput = {
      renderedHtml: unknownHtml,
      renderedText: "Hydrated content with details.".repeat(10),
      renderedTextLength: 300,
      nodeCount: totalNodes,
      domTree,
      playwrightFallbackUsed: false,
      blockedSubrequests: 0,
    };

    const output = analyzeScannedDocument(parseData, perceiveData);
    expect(output.machineOutputJson.detectedStack).toBe("unknown");
    const preview = output.machineOutputJson.generativeUiPreview!;
    expect(preview.before.visibleSummary).not.toContain("unknown shell");
    expect(preview.before.blindSpots.join(" ")).not.toContain("unknown hydration gap");
    expect(preview.after.bridgeSummary).not.toContain("(unknown)");
  });

  it("renders valid Obsidian + Signal Mint SVG badges across unified 85/65/45 tiers", () => {
    const ready = renderParsoryBadgeSvg({ domain: "example.com", score: 94 });
    expect(ready).toContain("<svg");
    expect(ready).toContain("94/100 Agent-Ready");
    expect(ready).toContain("#34D399");
    expect(ready).toContain("#0B0B12");

    const good = renderParsoryBadgeSvg({ domain: "example.com", score: 72 });
    expect(good).toContain("72/100 Good");
    expect(good).toContain("#6A5CFF");

    const signals = renderParsoryBadgeSvg({ domain: "example.com", score: 50 });
    expect(signals).toContain("50/100 Needs Signals");
    expect(signals).toContain("#FF8A3D");

    const blind = renderParsoryBadgeSvg({ domain: "example.com", score: 41 });
    expect(blind).toContain("41/100 Agent-Blind");
    expect(blind).toContain("#F43F5E");
  });
});
