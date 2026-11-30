import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { analyzeScannedDocument } from "../analyzer";
import { renderParsoryBadgeSvg } from "../badge";
import { buildSemanticDomTree } from "../dom-tree";
import { generateFixPackZip } from "../fix-pack";
import { evaluateRobotsAiPolicies } from "../robots-parser";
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
    expect(filename).toBe("parsory-fix-pack-example.com.zip");

    const loaded = await JSZip.loadAsync(buffer);
    expect(loaded.file("llms.txt")).toBeTruthy();
    expect(loaded.file("schema-org.jsonld")).toBeTruthy();
    expect(loaded.file("robots-ai-patch.txt")).toBeTruthy();
    expect(loaded.file("AI_IDE_FIX_PROMPT.md")).toBeTruthy();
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
