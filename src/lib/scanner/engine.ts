import * as cheerio from "cheerio";
import type { Browser } from "playwright";
import { env } from "@/lib/env";
import {
  assertSafeUrl,
  createPlaywrightRouteGuard,
  safeFetch,
  SsrfBlockedError,
} from "@/lib/security/ssrf-guard";
import { normalizeDomain } from "@/lib/utils/url";
import type { DiscoveredRouteSummary, PipelineStage } from "@/types/scan";
import { analyzeScannedDocument } from "./analyzer";
import { buildSemanticDomTree } from "./dom-tree";
import {
  evaluateRobotsAiPolicies,
  parseContentSignalPolicy,
} from "./robots-parser";
import type {
  FullScanExecutionOutput,
  ParseStageOutput,
  PerceiveStageOutput,
} from "./types";

export interface ScanProgressCallback {
  (stage: PipelineStage, progress: number, message: string): Promise<void> | void;
}

function extractRawTextLength(html: string): number {
  const $ = cheerio.load(html || "");
  $("script,style,noscript,svg,template").remove();
  return $("body").text().replace(/\s+/g, " ").trim().length;
}

function detectWafOrChallenge(
  status: number,
  headers: Record<string, string>,
  html: string,
): boolean {
  if (status === 403 || status === 429 || status === 503) {
    if (
      headers["cf-mitigated"] ||
      /just a moment|attention required|checking your browser|cf-challenge|captcha|verify you are human|ddos-guard/i.test(
        html.slice(0, 12_000),
      )
    ) {
      return true;
    }
    return status === 403 || status === 429;
  }
  const headSlice = html.slice(0, 8_000);
  return /cf-browser-verification|challenges\.cloudflare\.com\/turnstile|hcaptcha\.com\/1\/api\.js|g-recaptcha/i.test(
    headSlice,
  ) && extractRawTextLength(html) < 250;
}

async function safeProbeOptionalFile(
  origin: string,
  path: string,
  timeoutMs = 5_000,
): Promise<{ ok: boolean; status: number; body: string; contentType: string }> {
  try {
    const res = await safeFetch(`${origin}${path}`, {
      method: "GET",
      timeoutMs,
      maxRedirects: 3,
      maxBytes: 256 * 1024,
    });
    const contentType = res.headers["content-type"] ?? "";
    const ok = res.status >= 200 && res.status < 300;
    return { ok, status: res.status, body: res.body, contentType };
  } catch {
    return { ok: false, status: 0, body: "", contentType: "" };
  }
}

async function probeMarkdownNegotiation(
  targetUrl: string,
  timeoutMs = 4_000,
): Promise<boolean> {
  try {
    const res = await safeFetch(targetUrl, {
      method: "GET",
      headers: {
        accept: "text/markdown, text/plain;q=0.8",
      },
      timeoutMs,
      maxRedirects: 3,
      maxBytes: 64 * 1024,
    });
    const ct = (res.headers["content-type"] ?? "").toLowerCase();
    return res.status >= 200 && res.status < 300 && ct.includes("text/markdown");
  } catch {
    return false;
  }
}

const AGENT_LINK_REL_PATTERN =
  /^(?:api-catalog|service-doc|service-desc|describedby|llms|mcp|agent-skills|oauth-protected-resource|https:\/\/modelcontextprotocol\.io\/rel\/server-card)$/i;

/**
 * Extracts RFC 8288 agent-relevant `rel` types from the HTTP `Link` header,
 * safely handling commas inside `<uri>` targets and quoted parameter values.
 */
export function extractAgentLinkRelations(linkHeader: string | undefined): string[] {
  if (!linkHeader || !linkHeader.trim()) return [];
  const found = new Set<string>();

  const entryPattern = /<[^>]+>(?:\s*;\s*(?:[^,"']+|"[^"]*")*)*/g;
  const entries = linkHeader.match(entryPattern) ?? [];

  for (const segment of entries) {
    const relMatch = /;\s*rel\s*=\s*(?:"([^"]+)"|([^\s;,]+))/i.exec(segment);
    if (!relMatch) continue;
    const rawRels = (relMatch[1] ?? relMatch[2] ?? "").trim();
    for (const rel of rawRels.split(/\s+/)) {
      if (AGENT_LINK_REL_PATTERN.test(rel)) {
        found.add(rel.toLowerCase());
      }
    }
  }

  return Array.from(found);
}

function extractFirstPriceSignal(html: string): string | null {
  const $ = cheerio.load(html || "");
  let jsonLdPrice: string | null = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (jsonLdPrice) return;
    try {
      const raw = $(el).text().trim();
      const match =
        /"price"\s*:\s*"?(\d+(?:[.,]\d{1,2})?)"?[\s\S]{0,120}?"priceCurrency"\s*:\s*"([A-Z]{3})"/i.exec(
          raw,
        ) ||
        /"priceCurrency"\s*:\s*"([A-Z]{3})"[\s\S]{0,120}?"price"\s*:\s*"?(\d+(?:[.,]\d{1,2})?)"?/i.exec(
          raw,
        );
      if (match) {
        const isCurrencyFirst = /^[A-Z]{3}$/.test(match[1] ?? "");
        const price = isCurrencyFirst ? match[2] : match[1];
        const currency = isCurrencyFirst ? match[1] : match[2];
        if (price && Number(price.replace(",", ".")) > 0) {
          jsonLdPrice = `${currency} ${price}`;
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  });
  if (jsonLdPrice) return jsonLdPrice;

  $("script,style,noscript,svg").remove();
  const text = $("body").text().replace(/\s+/g, " ");
  const textMatch =
    /(?:€|\$|£)\s?\d{1,4}(?:[.,]\d{2})?(?:\s?\/\s?(?:mo|month|yr|year|Monat|Jahr))?|\d{1,4}(?:[.,]\d{2})?\s?(?:€|EUR|USD)(?:\s?\/\s?(?:mo|month|yr|year|Monat|Jahr))?/i.exec(
      text,
    );
  return textMatch ? textMatch[0].trim() : null;
}

/**
 * Bounded same-origin key-route discovery peek (max 2 fetches: 1 pricing route + 1 docs/API route).
 * Always routed through `safeFetch` with strict 4s timeout & 256 KB cap.
 */
async function probeBoundedKeyRoutes(
  rawHtml: string,
  finalUrl: string,
): Promise<DiscoveredRouteSummary[]> {
  const parsedBase = new URL(finalUrl);
  const currentPath = parsedBase.pathname.replace(/\/+$/, "") || "/";
  const $ = cheerio.load(rawHtml || "");

  let pricingPath: string | null = null;
  let docsPath: string | null = null;

  $("a[href]").each((_, el) => {
    if (pricingPath && docsPath) return;
    const rawHref = $(el).attr("href")?.trim();
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("javascript:")) {
      return;
    }
    try {
      const resolved = new URL(rawHref, finalUrl);
      if (resolved.origin !== parsedBase.origin) return;
      const cleanPath = resolved.pathname.replace(/\/+$/, "") || "/";
      if (cleanPath === currentPath) return;

      if (!pricingPath && /^\/(?:pricing|plans|preise|tarife)(?:\/.*)?$/i.test(cleanPath)) {
        pricingPath = cleanPath;
      } else if (!docsPath && /^\/(?:docs|api-docs|developers|documentation|api)(?:\/.*)?$/i.test(cleanPath)) {
        docsPath = cleanPath;
      }
    } catch {
      // ignore malformed href
    }
  });

  const targets: Array<{ kind: "pricing" | "docs"; path: string }> = [];
  if (pricingPath) targets.push({ kind: "pricing", path: pricingPath });
  if (docsPath) targets.push({ kind: "docs", path: docsPath });
  if (targets.length === 0) return [];

  const results = await Promise.all(
    targets.map(async (target): Promise<DiscoveredRouteSummary | null> => {
      const probe = await safeProbeOptionalFile(parsedBase.origin, target.path, 4_000);
      if (!probe.ok) return null;
      const route$ = cheerio.load(probe.body || "");
      const routeTitle = route$("title").first().text().replace(/\s+/g, " ").trim() || null;
      const detectedPrice = extractFirstPriceSignal(probe.body);
      return {
        path: target.path,
        kind: target.kind,
        status: probe.status,
        title: routeTitle ? routeTitle.slice(0, 120) : null,
        hasPricingSignal: Boolean(detectedPrice) || /pricing|plan|€|\$/i.test(probe.body.slice(0, 16_000)),
        detectedPrice,
      };
    }),
  );

  return results.filter((r): r is DiscoveredRouteSummary => r !== null);
}

async function runParseStage(targetUrl: string): Promise<ParseStageOutput> {
  // Primary SSRF-hardened raw HTML fetch (no JavaScript)
  const mainRes = await safeFetch(targetUrl, {
    method: "GET",
    timeoutMs: Math.min(12_000, env.scanTimeoutMs),
    maxRedirects: 5,
    maxBytes: 3 * 1024 * 1024,
  });

  const finalParsedUrl = new URL(mainRes.url);
  const origin = finalParsedUrl.origin;
  const normalizedDomain = normalizeDomain(finalParsedUrl.hostname);

  // Parallel open-protocol discovery checks + bounded key-route peek on the same verified origin
  const [
    robotsRes,
    llmsRes,
    llmsFullRes,
    sitemapRes,
    mcpRes,
    mcpServerCardRes,
    agentCardRes,
    apiCatalogRes,
    agentSkillsRes,
    openApiRes,
    supportsMarkdownAccept,
    discoveredRoutes,
  ] = await Promise.all([
    safeProbeOptionalFile(origin, "/robots.txt"),
    safeProbeOptionalFile(origin, "/llms.txt"),
    safeProbeOptionalFile(origin, "/llms-full.txt"),
    safeProbeOptionalFile(origin, "/sitemap.xml"),
    safeProbeOptionalFile(origin, "/.well-known/mcp.json"),
    safeProbeOptionalFile(origin, "/.well-known/mcp/server-card.json"),
    safeProbeOptionalFile(origin, "/.well-known/agent.json"),
    safeProbeOptionalFile(origin, "/.well-known/api-catalog"),
    safeProbeOptionalFile(origin, "/.well-known/agent-skills/index.json"),
    safeProbeOptionalFile(origin, "/openapi.json"),
    probeMarkdownNegotiation(mainRes.url),
    probeBoundedKeyRoutes(mainRes.body, mainRes.url),
  ]);

  const robotsTxt =
    robotsRes.ok && !robotsRes.contentType.toLowerCase().includes("text/html")
      ? robotsRes.body
      : null;

  const llmsTxt =
    llmsRes.ok && !llmsRes.contentType.toLowerCase().includes("text/html")
      ? llmsRes.body
      : null;

  const hasLlmsFullTxt =
    llmsFullRes.ok &&
    !llmsFullRes.contentType.toLowerCase().includes("text/html") &&
    llmsFullRes.body.trim().length > 20;

  const hasSitemapXml =
    sitemapRes.ok &&
    (sitemapRes.contentType.toLowerCase().includes("xml") ||
      sitemapRes.body.includes("<urlset") ||
      sitemapRes.body.includes("<sitemapindex"));

  const isJsonLike = (res: { ok: boolean; body: string; contentType: string }) =>
    res.ok &&
    !res.contentType.toLowerCase().includes("text/html") &&
    (res.contentType.toLowerCase().includes("json") ||
      res.body.trim().startsWith("{"));

  const hasMcpManifest = isJsonLike(mcpRes);
  const hasMcpServerCard = isJsonLike(mcpServerCardRes);
  const hasAgentCard = isJsonLike(agentCardRes);
  const hasApiCatalog =
    isJsonLike(apiCatalogRes) ||
    (apiCatalogRes.ok && apiCatalogRes.contentType.toLowerCase().includes("linkset"));
  const hasAgentSkills = isJsonLike(agentSkillsRes);

  const hasOpenApiSpec =
    openApiRes.ok &&
    !openApiRes.contentType.toLowerCase().includes("text/html") &&
    (openApiRes.contentType.toLowerCase().includes("json") ||
      openApiRes.body.includes('"openapi"'));

  const robotsPolicies = evaluateRobotsAiPolicies(
    robotsTxt,
    finalParsedUrl.pathname || "/",
  );
  const contentSignal = parseContentSignalPolicy(robotsTxt);
  const agentLinkRelations = extractAgentLinkRelations(mainRes.headers["link"]);

  const rawTextLength = extractRawTextLength(mainRes.body);
  const wafOrChallengeDetected = detectWafOrChallenge(
    mainRes.status,
    mainRes.headers,
    mainRes.body,
  );

  return {
    requestedUrl: targetUrl,
    finalUrl: mainRes.url,
    normalizedDomain,
    httpStatus: mainRes.status,
    ttfbMs: mainRes.ttfbMs,
    responseHeaders: mainRes.headers,
    rawHtml: mainRes.body,
    rawTextLength,
    wafOrChallengeDetected,
    supportsMarkdownAccept,
    xRobotsTag: mainRes.headers["x-robots-tag"] ?? null,
    robotsTxt,
    robotsPolicies,
    contentSignal,
    llmsTxt,
    hasLlmsFullTxt,
    hasSitemapXml,
    hasMcpManifest,
    hasMcpServerCard,
    hasAgentCard,
    hasApiCatalog,
    hasAgentSkills,
    hasOpenApiSpec,
    agentLinkRelations,
    discoveredRoutes,
  };
}

async function runPerceiveStage(
  parseData: ParseStageOutput,
  browser: Browser | null,
): Promise<PerceiveStageOutput> {
  // Re-verify final URL before passing to Playwright
  await assertSafeUrl(parseData.finalUrl);

  if (!browser) {
    const { domTree, totalNodes } = buildSemanticDomTree(parseData.rawHtml);
    const $ = cheerio.load(parseData.rawHtml || "");
    $("script,style,noscript,svg").remove();
    const text = $("body").text().replace(/\s+/g, " ").trim();
    return {
      renderedHtml: parseData.rawHtml,
      renderedText: text,
      renderedTextLength: text.length,
      nodeCount: totalNodes,
      domTree,
      playwrightFallbackUsed: true,
      blockedSubrequests: 0,
    };
  }

  let blockedSubrequests = 0;
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (compatible; ParsoryBot/1.0; +https://parsory.com/bot) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    viewport: { width: 1440, height: 900 },
    javaScriptEnabled: true,
    ignoreHTTPSErrors: false,
    bypassCSP: false,
    serviceWorkers: "block",
  });

  try {
    const routeGuard = createPlaywrightRouteGuard({
      onBlocked: () => {
        blockedSubrequests += 1;
      },
    });
    await context.route("**/*", routeGuard);

    const page = await context.newPage();
    page.setDefaultTimeout(env.scanTimeoutMs);
    page.setDefaultNavigationTimeout(env.scanTimeoutMs);

    await page.goto(parseData.finalUrl, {
      waitUntil: "domcontentloaded",
      timeout: env.scanTimeoutMs,
    });

    // Allow short hydration settle window without exceeding budget
    await page
      .waitForLoadState("networkidle", { timeout: 2_500 })
      .catch(() => undefined);

    // Ensure post-redirect URL stayed on a safe public origin
    const landedUrl = page.url();
    if (landedUrl && landedUrl !== "about:blank") {
      await assertSafeUrl(landedUrl);
    }

    const rawRenderedHtml = await page.content();
    const MAX_RENDERED_HTML_CHARS = 4 * 1024 * 1024;
    const renderedHtml =
      rawRenderedHtml.length > MAX_RENDERED_HTML_CHARS
        ? rawRenderedHtml.slice(0, MAX_RENDERED_HTML_CHARS)
        : rawRenderedHtml;
    const pageMetrics = await page.evaluate(() => {
      const nodeCount = document.querySelectorAll("*").length;
      const renderedText = (document.body?.innerText ?? "")
        .replace(/\s+/g, " ")
        .trim();
      return { nodeCount, renderedText };
    });

    const { domTree, totalNodes } = buildSemanticDomTree(renderedHtml);

    return {
      renderedHtml,
      renderedText: pageMetrics.renderedText,
      renderedTextLength: pageMetrics.renderedText.length,
      nodeCount: Math.max(pageMetrics.nodeCount, totalNodes),
      domTree,
      playwrightFallbackUsed: false,
      blockedSubrequests,
    };
  } catch (err) {
    if (err instanceof SsrfBlockedError) {
      throw err;
    }
    // Graceful fallback to raw HTML if Playwright navigation times out on a slow site
    const { domTree, totalNodes } = buildSemanticDomTree(parseData.rawHtml);
    const $ = cheerio.load(parseData.rawHtml || "");
    $("script,style,noscript,svg").remove();
    const text = $("body").text().replace(/\s+/g, " ").trim();
    return {
      renderedHtml: parseData.rawHtml,
      renderedText: text,
      renderedTextLength: text.length,
      nodeCount: totalNodes,
      domTree,
      playwrightFallbackUsed: true,
      blockedSubrequests,
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}

export async function executeFullScan(params: {
  targetUrl: string;
  browser: Browser | null;
  onStage?: ScanProgressCallback;
}): Promise<FullScanExecutionOutput> {
  const start = Date.now();

  // Stage 1: PARSE
  await params.onStage?.(
    "parse",
    20,
    "Fetching raw HTTP response, robots.txt AI policies & /llms.txt...",
  );
  const parseData = await runParseStage(params.targetUrl);

  // Stage 2: PERCEIVE
  await params.onStage?.(
    "perceive",
    50,
    "Rendering hydrated DOM in sandboxed Chromium & measuring SSR gap...",
  );
  const perceiveData = await runPerceiveStage(parseData, params.browser);

  // Stage 3: ANALYZE
  await params.onStage?.(
    "analyze",
    78,
    "Scoring 10 deterministic checks, Schema.org entities & semantic density...",
  );
  const analysis = analyzeScannedDocument(parseData, perceiveData);

  // Stage 4: SIGNALIZE
  await params.onStage?.(
    "signalize",
    95,
    "Synthesizing machine-readable JSON & ready-to-deploy llms.txt...",
  );

  const durationMs = Date.now() - start;

  return {
    ...analysis,
    finalUrl: parseData.finalUrl,
    nodeCount: perceiveData.nodeCount,
    durationMs,
    domTree: perceiveData.domTree,
  };
}
