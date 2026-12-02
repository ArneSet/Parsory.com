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
import type { PipelineStage } from "@/types/scan";
import { analyzeScannedDocument } from "./analyzer";
import { buildSemanticDomTree } from "./dom-tree";
import { evaluateRobotsAiPolicies } from "./robots-parser";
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

  // Parallel discovery checks on the same verified origin
  const [
    robotsRes,
    llmsRes,
    llmsFullRes,
    sitemapRes,
    mcpRes,
    openApiRes,
    supportsMarkdownAccept,
  ] = await Promise.all([
    safeProbeOptionalFile(origin, "/robots.txt"),
    safeProbeOptionalFile(origin, "/llms.txt"),
    safeProbeOptionalFile(origin, "/llms-full.txt"),
    safeProbeOptionalFile(origin, "/sitemap.xml"),
    safeProbeOptionalFile(origin, "/.well-known/mcp.json"),
    safeProbeOptionalFile(origin, "/openapi.json"),
    probeMarkdownNegotiation(mainRes.url),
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

  const hasMcpManifest =
    mcpRes.ok &&
    (mcpRes.contentType.toLowerCase().includes("json") ||
      mcpRes.body.trim().startsWith("{"));

  const hasOpenApiSpec =
    openApiRes.ok &&
    (openApiRes.contentType.toLowerCase().includes("json") ||
      openApiRes.body.includes('"openapi"'));

  const robotsPolicies = evaluateRobotsAiPolicies(
    robotsTxt,
    finalParsedUrl.pathname || "/",
  );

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
    llmsTxt,
    hasLlmsFullTxt,
    hasSitemapXml,
    hasMcpManifest,
    hasOpenApiSpec,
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
