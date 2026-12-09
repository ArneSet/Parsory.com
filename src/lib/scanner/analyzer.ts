import * as cheerio from "cheerio";
import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import type {
  ContentSignalPolicy,
  ContentSignals,
  DetectedCapability,
  DetectedStack,
  DiscoveredRouteSummary,
  EntityItem,
  GenerativeUiPreview,
  MachineOutputJson,
  MetadataChecks,
  OpenProtocolSignals,
  PillarScores,
  ScanCheck,
} from "@/types/scan";
import type {
  AnalyzeStageOutput,
  ParseStageOutput,
  PerceiveStageOutput,
} from "./types";
import { parseContentSignalPolicy } from "./robots-parser";

function clampScore(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function cleanText(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

interface ParsedJsonLdSummary {
  validBlocks: number;
  invalidBlocks: number;
  types: string[];
  organizationNames: string[];
  productNames: string[];
  pricingSignals: string[];
  potentialActions: string[];
  rawObjects: Record<string, unknown>[];
}

function collectJsonLdNodes(
  node: unknown,
  out: ParsedJsonLdSummary,
  depth = 0,
): void {
  if (depth > 6 || !node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdNodes(item, out, depth + 1);
    return;
  }
  if (typeof node !== "object") return;

  const rec = node as Record<string, unknown>;
  if (Array.isArray(rec["@graph"])) {
    collectJsonLdNodes(rec["@graph"], out, depth + 1);
  }

  const rawType = rec["@type"];
  const types = Array.isArray(rawType)
    ? rawType.filter((t): t is string => typeof t === "string")
    : typeof rawType === "string"
      ? [rawType]
      : [];

  for (const t of types) {
    if (!out.types.includes(t)) out.types.push(t);
    const name = typeof rec["name"] === "string" ? cleanText(rec["name"]) : null;
    if (
      name &&
      /organization|corporation|localbusiness|brand/i.test(t) &&
      !out.organizationNames.includes(name)
    ) {
      out.organizationNames.push(name);
    }
    if (
      name &&
      /product|softwareapplication|webapplication|service|course/i.test(t) &&
      !out.productNames.includes(name)
    ) {
      out.productNames.push(name);
    }
    if (/offer|pricespecification/i.test(t)) {
      const price = rec["price"] ?? rec["lowPrice"];
      const currency = rec["priceCurrency"] ?? "";
      if (price !== undefined) {
        out.pricingSignals.push(`${currency} ${price}`.trim());
      }
    }
    if (/action$/i.test(t) && !out.potentialActions.includes(t)) {
      out.potentialActions.push(t);
    }
  }

  if (rec["potentialAction"]) {
    collectJsonLdNodes(rec["potentialAction"], out, depth + 1);
  }
  if (rec["offers"]) {
    collectJsonLdNodes(rec["offers"], out, depth + 1);
  }
  if (rec["publisher"]) {
    collectJsonLdNodes(rec["publisher"], out, depth + 1);
  }
  if (rec["brand"]) {
    collectJsonLdNodes(rec["brand"], out, depth + 1);
  }
}

function parseJsonLd($: cheerio.CheerioAPI): ParsedJsonLdSummary {
  const summary: ParsedJsonLdSummary = {
    validBlocks: 0,
    invalidBlocks: 0,
    types: [],
    organizationNames: [],
    productNames: [],
    pricingSignals: [],
    potentialActions: [],
    rawObjects: [],
  };

  $('script[type="application/ld+json"]').each((_, el) => {
    const content = $(el).text().trim();
    if (!content) return;
    try {
      const parsed = JSON.parse(content) as unknown;
      summary.validBlocks += 1;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        summary.rawObjects.push(parsed as Record<string, unknown>);
      }
      collectJsonLdNodes(parsed, summary);
    } catch {
      summary.invalidBlocks += 1;
    }
  });

  return summary;
}

function extractReadableText(html: string, url: string): {
  title: string | null;
  excerpt: string | null;
  textContent: string;
} {
  try {
    const dom = new JSDOM(html, { url });
    const reader = new Readability(dom.window.document);
    const parsed = reader.parse();
    dom.window.close();
    if (parsed && parsed.textContent) {
      return {
        title: parsed.title ? cleanText(parsed.title) : null,
        excerpt: parsed.excerpt ? cleanText(parsed.excerpt) : null,
        textContent: cleanText(parsed.textContent),
      };
    }
  } catch {
    // Fall back to Cheerio text extraction
  }

  const $ = cheerio.load(html);
  $("script,style,noscript,svg").remove();
  const bodyText = cleanText($("body").text());
  return {
    title: cleanText($("title").first().text()) || null,
    excerpt: bodyText.slice(0, 260) || null,
    textContent: bodyText,
  };
}

export function detectStack(
  rawHtml: string,
  renderedHtml: string,
  ssrRetentionRatio: number,
): DetectedStack {
  const combined = `${rawHtml.slice(0, 80_000)}\n${renderedHtml.slice(0, 80_000)}`;
  if (/__NEXT_DATA__|\/_next\/static|next-route-announcer/i.test(combined)) {
    return "nextjs";
  }
  if (/cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(combined)) {
    return "shopify";
  }
  if (/wp-content\/|wp-includes\/|<meta[^>]+generator[^>]+wordpress/i.test(combined)) {
    return "wordpress";
  }
  if (/astro-island|<meta[^>]+generator[^>]+astro/i.test(combined)) {
    return "astro";
  }
  if (
    ssrRetentionRatio < 0.35 &&
    /<div[^>]+id=["'](?:root|app|__nuxt)["'][^>]*>\s*<\/div>/i.test(rawHtml)
  ) {
    return "react-spa";
  }
  if (rawHtml.trim().length > 0 && ssrRetentionRatio >= 0.75) {
    return "static-html";
  }
  return "unknown";
}

function detectWebMcpAndCommerce(
  html: string,
  headers: Record<string, string>,
): { hasWebMcp: boolean; commerceProtocols: string[] } {
  const sample = html.slice(0, 120_000);
  const hasWebMcp =
    /navigator\.modelContext|webmcp|toolname\s*=\s*["']|tooldescription\s*=\s*["']/i.test(
      sample,
    );

  const commerceProtocols: string[] = [];
  if (
    headers["x-payment-required"] ||
    headers["payment-required"] ||
    /\bx402\b/i.test(sample)
  ) {
    commerceProtocols.push("x402");
  }
  if (/\.well-known\/ucp|universal-commerce-protocol/i.test(sample)) {
    commerceProtocols.push("UCP");
  }
  if (/agentic-commerce-protocol|\/checkout_sessions\b/i.test(sample)) {
    commerceProtocols.push("ACP");
  }

  return { hasWebMcp, commerceProtocols };
}

function detectCapabilities(params: {
  $: cheerio.CheerioAPI;
  keyLinks: Array<{ label: string; href: string }>;
  discoveredRoutes: DiscoveredRouteSummary[];
  jsonLd: ParsedJsonLdSummary;
  openProtocols: OpenProtocolSignals;
}): DetectedCapability[] {
  const { $, keyLinks, discoveredRoutes, jsonLd, openProtocols } = params;
  const capabilities: DetectedCapability[] = [];
  const seenKinds = new Set<DetectedCapability["kind"]>();

  const hasApiOrMcp =
    openProtocols.hasMcpServerCard ||
    openProtocols.hasLegacyMcpJson ||
    openProtocols.hasApiCatalog ||
    openProtocols.hasOpenApiSpec;

  const add = (cap: DetectedCapability) => {
    if (seenKinds.has(cap.kind)) return;
    seenKinds.add(cap.kind);
    capabilities.push(cap);
  };

  // Search
  const searchInput = $('input[type="search"], form[role="search"], input[name="q"], input[name="search"]').first();
  const hasSearchAction = jsonLd.potentialActions.some((a) => /searchaction/i.test(a));
  if (searchInput.length > 0 || hasSearchAction) {
    const formAction = searchInput.closest("form").attr("action")?.trim();
    const isLabeled = Boolean(
      searchInput.attr("aria-label") ||
        searchInput.attr("placeholder") ||
        searchInput.attr("name"),
    );
    add({
      kind: "search",
      label: "Site or catalog search",
      endpointOrHref: formAction || undefined,
      machineCallable: hasSearchAction || openProtocols.hasWebMcp || (Boolean(formAction) && isLabeled),
    });
  }

  // Pricing
  const pricingRoute = discoveredRoutes.find((r) => r.kind === "pricing");
  const pricingLink = keyLinks.find((l) => /pricing|plans?|preise|tarife/i.test(`${l.label} ${l.href}`));
  if (pricingRoute || pricingLink || jsonLd.pricingSignals.length > 0) {
    add({
      kind: "pricing",
      label: "Pricing & plans",
      endpointOrHref: pricingRoute?.path || pricingLink?.href,
      machineCallable: jsonLd.pricingSignals.length > 0 || hasApiOrMcp,
    });
  }

  // Checkout / Buy
  const hasBuyAction = jsonLd.potentialActions.some((a) => /buyaction|orderaction/i.test(a));
  const checkoutLink = keyLinks.find((l) => /checkout|cart|buy|warenkorb|shop/i.test(`${l.label} ${l.href}`));
  if (hasBuyAction || checkoutLink || openProtocols.commerceProtocols.length > 0) {
    add({
      kind: "checkout",
      label: "Checkout / purchase flow",
      endpointOrHref: checkoutLink?.href,
      machineCallable: hasBuyAction || openProtocols.commerceProtocols.length > 0,
    });
  }

  // Booking
  const hasReserveAction = jsonLd.potentialActions.some((a) => /reserveaction/i.test(a));
  const bookingLink = keyLinks.find((l) => /book|demo|schedule|termin|reserv/i.test(`${l.label} ${l.href}`));
  if (hasReserveAction || bookingLink) {
    add({
      kind: "booking",
      label: "Booking or demo scheduling",
      endpointOrHref: bookingLink?.href,
      machineCallable: hasReserveAction || openProtocols.hasWebMcp,
    });
  }

  // Docs
  const docsRoute = discoveredRoutes.find((r) => r.kind === "docs");
  const docsLink = keyLinks.find((l) => /docs|documentation|api-docs|developers/i.test(`${l.label} ${l.href}`));
  if (docsRoute || docsLink) {
    add({
      kind: "docs",
      label: "Developer documentation",
      endpointOrHref: docsRoute?.path || docsLink?.href,
      machineCallable: openProtocols.hasApiCatalog || openProtocols.hasOpenApiSpec || openProtocols.hasAgentSkills,
    });
  }

  // API / MCP
  if (hasApiOrMcp || openProtocols.hasAgentCard) {
    add({
      kind: "api",
      label: "Machine API / MCP endpoint",
      endpointOrHref: openProtocols.hasMcpServerCard
        ? "/.well-known/mcp/server-card.json"
        : openProtocols.hasApiCatalog
          ? "/.well-known/api-catalog"
          : openProtocols.hasOpenApiSpec
            ? "/openapi.json"
            : "/.well-known/mcp.json",
      machineCallable: true,
    });
  }

  // Contact
  const contactLink = keyLinks.find((l) => /contact|kontakt|support/i.test(`${l.label} ${l.href}`));
  if (contactLink) {
    add({
      kind: "contact",
      label: "Support & contact",
      endpointOrHref: contactLink.href,
      machineCallable: false,
    });
  }

  // Auth
  const authLink = keyLinks.find((l) => /login|sign-?in|sign-?up|register|dashboard/i.test(`${l.label} ${l.href}`));
  if (authLink) {
    add({
      kind: "auth",
      label: "Account authentication",
      endpointOrHref: authLink.href,
      machineCallable: false,
    });
  }

  return capabilities;
}

function synthesizeLlmsTxt(params: {
  title: string;
  domain: string;
  url: string;
  description: string;
  headings: Array<{ level: number; text: string }>;
  keyLinks: Array<{ label: string; href: string }>;
  entities: EntityItem[];
  schemaTypes: string[];
  discoveredRoutes: DiscoveredRouteSummary[];
  capabilities: DetectedCapability[];
}): string {
  const lines: string[] = [];
  lines.push(`# ${params.title || params.domain}`);
  lines.push("");
  lines.push(
    `> ${params.description || `Machine-readable agent index for ${params.domain}.`}`,
  );
  lines.push("");
  lines.push("## Overview");
  lines.push(`- Canonical URL: ${params.url}`);
  lines.push(`- Domain: ${params.domain}`);
  if (params.schemaTypes.length > 0) {
    lines.push(`- Detected Schema.org Types: ${params.schemaTypes.join(", ")}`);
  }
  lines.push("");

  if (params.discoveredRoutes.length > 0) {
    lines.push("## Key Product & Developer Routes");
    for (const route of params.discoveredRoutes) {
      const priceNote = route.detectedPrice ? ` — detected price: ${route.detectedPrice}` : "";
      lines.push(
        `- [${route.title || route.path}](https://${params.domain}${route.path}) (${route.kind}${priceNote})`,
      );
    }
    lines.push("");
  }

  if (params.headings.length > 0) {
    lines.push("## Key Sections");
    for (const h of params.headings.slice(0, 10)) {
      lines.push(`- ${"#".repeat(Math.min(h.level, 3))} ${h.text}`);
    }
    lines.push("");
  }

  if (params.capabilities.length > 0) {
    lines.push("## Detected Capabilities");
    for (const cap of params.capabilities) {
      lines.push(
        `- **${cap.kind}**: ${cap.label}${cap.endpointOrHref ? ` (${cap.endpointOrHref})` : ""} — ${cap.machineCallable ? "machine-callable" : "human UI only"}`,
      );
    }
    lines.push("");
  }

  if (params.keyLinks.length > 0) {
    lines.push("## Core Pages & Signals");
    for (const link of params.keyLinks.slice(0, 15)) {
      lines.push(`- [${link.label}](${link.href})`);
    }
    lines.push("");
  }

  if (params.entities.length > 0) {
    lines.push("## Extracted Entities");
    for (const ent of params.entities.slice(0, 10)) {
      lines.push(
        `- **${ent.type}**: ${ent.label}${ent.value ? ` (${ent.value})` : ""}`,
      );
    }
    lines.push("");
  }

  lines.push("## Agent Discovery");
  lines.push(`- [Robots Policy](https://${params.domain}/robots.txt)`);
  lines.push(`- [Sitemap](https://${params.domain}/sitemap.xml)`);
  lines.push(`- [MCP Server Card](https://${params.domain}/.well-known/mcp/server-card.json)`);
  lines.push(`- [API Catalog](https://${params.domain}/.well-known/api-catalog)`);
  lines.push("");
  lines.push(
    "<!-- Generated deterministically by Parsory (https://parsory.com) -->",
  );

  return lines.join("\n");
}

/**
 * Pure deterministic analysis stage powering the 10 checks, scores,
 * metadata checklist, entities, content signals, machine JSON, and llms.txt.
 */
export function analyzeScannedDocument(
  parseData: ParseStageOutput,
  perceiveData: PerceiveStageOutput,
): AnalyzeStageOutput {
  const html = perceiveData.renderedHtml || parseData.rawHtml;
  const $ = cheerio.load(html);

  const title = cleanText($("title").first().text()) || null;
  const description =
    cleanText($('meta[name="description"]').attr("content") ?? "") || null;
  const canonicalUrl =
    cleanText($('link[rel="canonical"]').attr("href") ?? "") || null;
  const ogTitle =
    cleanText($('meta[property="og:title"]').attr("content") ?? "") || null;
  const ogDescription =
    cleanText($('meta[property="og:description"]').attr("content") ?? "") ||
    null;
  const ogImage =
    cleanText($('meta[property="og:image"]').attr("content") ?? "") || null;
  const ogSiteName =
    cleanText($('meta[property="og:site_name"]').attr("content") ?? "") || null;
  const lang = cleanText($("html").attr("lang") ?? "") || null;
  const metaRobots =
    cleanText($('meta[name="robots"]').attr("content") ?? "") || null;

  const jsonLd = parseJsonLd($);
  const readable = extractReadableText(html, parseData.finalUrl);

  // Headings
  const headings: Array<{ level: number; text: string }> = [];
  $("h1, h2, h3").each((_, el) => {
    const tag = el.tagName.toLowerCase();
    const level = Number(tag.slice(1));
    const text = cleanText($(el).text());
    if (text && text.length <= 180) {
      headings.push({ level, text });
    }
  });
  const h1Count = headings.filter((h) => h.level === 1).length;
  const h2Count = headings.filter((h) => h.level === 2).length;

  // Key internal/external navigation links
  const seenLinks = new Set<string>();
  const keyLinks: Array<{ label: string; href: string }> = [];
  const baseOrigin = new URL(parseData.finalUrl).origin;
  $("header a[href], nav a[href], main a[href], footer a[href]").each((_, el) => {
    if (keyLinks.length >= 20) return;
    const rawHref = $(el).attr("href")?.trim();
    const label = cleanText($(el).text());
    if (!rawHref || !label || label.length < 2 || label.length > 64) return;
    if (rawHref.startsWith("#") || rawHref.startsWith("javascript:") || rawHref.startsWith("mailto:")) {
      return;
    }
    try {
      const resolved = new URL(rawHref, parseData.finalUrl).toString();
      if (!resolved.startsWith(baseOrigin)) return;
      if (seenLinks.has(resolved)) return;
      seenLinks.add(resolved);
      keyLinks.push({ label, href: resolved });
    } catch {
      // ignore invalid href
    }
  });

  // Semantic landmark vs div-soup ratio
  const semanticCount = $(
    "main, article, section, header, nav, footer, aside, h1, h2, h3, h4, p, ul, ol, li, table, dl, figure, figcaption, form, label, button",
  ).length;
  const divSpanCount = $("div, span").length;
  const landmarkTagsPresent = [
    $("main").length > 0,
    $("header").length > 0,
    $("nav").length > 0,
    $("footer").length > 0,
    $("article, section").length > 0,
  ].filter(Boolean).length;

  const semanticRatio =
    semanticCount + divSpanCount > 0
      ? semanticCount / (semanticCount + divSpanCount)
      : 0;

  // SSR retention ratio
  const rawLen = Math.max(0, parseData.rawTextLength);
  const renderedLen = Math.max(0, perceiveData.renderedTextLength);
  const ssrRetentionRatio =
    renderedLen === 0
      ? rawLen > 0
        ? 1
        : 0
      : Math.min(1, rawLen / Math.max(1, renderedLen));

  // Token estimate
  const effectiveText =
    readable.textContent.length >= 80
      ? readable.textContent
      : perceiveData.renderedText;
  const tokenEstimate = Math.ceil(effectiveText.length / 4);

  // Actionable CTAs & forms
  const buttonsAndForms = $("button, form, a[href]").length;
  const descriptiveLinks = keyLinks.filter(
    (l) => !/^(click here|read more|learn more|here|more)$/i.test(l.label),
  ).length;

  // Metadata checklist (4 Master Board checklist items)
  const hasTitle = Boolean(title && title.length >= 3);
  const hasCanonical = Boolean(canonicalUrl);
  const hasOpenGraph = Boolean(ogTitle && (ogDescription || ogImage));
  const hasStructuredData = jsonLd.validBlocks > 0;

  const metadataChecks: MetadataChecks = {
    title: hasTitle,
    canonicalUrl: hasCanonical,
    openGraph: hasOpenGraph,
    structuredData: hasStructuredData,
    details: {
      title,
      description,
      canonicalUrl,
      ogTitle,
      ogDescription,
      ogImage,
      lang,
      metaRobots,
      schemaTypes: jsonLd.types.length > 0 ? jsonLd.types.join(", ") : null,
    },
  };

  // Compute Metadata Integrity Score (0-100)
  let metadataScore = 0;
  if (hasTitle) metadataScore += title && title.length >= 10 && title.length <= 75 ? 22 : 16;
  if (description) metadataScore += description.length >= 40 && description.length <= 180 ? 18 : 12;
  if (hasCanonical) metadataScore += 18;
  if (ogTitle) metadataScore += 8;
  if (ogDescription) metadataScore += 7;
  if (ogImage) metadataScore += 5;
  if (hasStructuredData) metadataScore += jsonLd.types.length >= 2 ? 16 : 12;
  if (lang) metadataScore += 6;
  const metadataIntegrityScore = clampScore(metadataScore);

  // Extract Entities (directly powering Master Board "Entity Extraction" pills)
  const entities: EntityItem[] = [];
  const orgName =
    jsonLd.organizationNames[0] ||
    ogSiteName ||
    (title ? title.split(/[|\-–—]/)[0]?.trim() : null) ||
    parseData.normalizedDomain;
  if (orgName) {
    entities.push({
      type: "Organization",
      label: orgName.slice(0, 48),
      value: parseData.normalizedDomain,
      verified: jsonLd.organizationNames.length > 0 || Boolean(ogSiteName),
    });
  }

  const productName =
    jsonLd.productNames[0] ||
    headings.find((h) => h.level === 1)?.text.slice(0, 48) ||
    null;
  if (productName) {
    entities.push({
      type: "Product",
      label: productName,
      value: jsonLd.productNames.length > 0 ? "Schema.org Product" : "Primary H1",
      verified: jsonLd.productNames.length > 0,
    });
  }

  const pricingDetected =
    jsonLd.pricingSignals[0] ||
    (/\b(?:pricing|plans?|free|pro|enterprise|\$\d+|€\d+|\/mo)\b/i.test(
      perceiveData.renderedText,
    )
      ? "Plans detected"
      : null);
  if (pricingDetected) {
    entities.push({
      type: "Pricing",
      label: pricingDetected.slice(0, 42),
      value: keyLinks.find((l) => /pricing|plan/i.test(l.label + l.href))?.href,
      verified: jsonLd.pricingSignals.length > 0,
    });
  }

  if (jsonLd.types.length > 0) {
    entities.push({
      type: "Schema",
      label: jsonLd.types.slice(0, 3).join(", "),
      value: `${jsonLd.validBlocks} JSON-LD block${jsonLd.validBlocks === 1 ? "" : "s"}`,
      verified: true,
    });
  }

  entities.push({
    type: "URL",
    label: canonicalUrl || parseData.finalUrl,
    verified: hasCanonical,
  });

  const conceptText =
    description?.slice(0, 52) ||
    headings.find((h) => h.level === 2)?.text.slice(0, 52) ||
    null;
  if (conceptText) {
    entities.push({
      type: "Concept",
      label: conceptText,
      verified: Boolean(description),
    });
  }

  // Content Signals (0-100 each)
  const readableRatio =
    renderedLen > 0
      ? Math.min(1, readable.textContent.length / Math.max(1, renderedLen))
      : 0;
  const textClarity = clampScore(
    (effectiveText.length >= 250 ? 55 : (effectiveText.length / 250) * 55) +
      readableRatio * 30 +
      (title && description ? 15 : title ? 8 : 0),
  );

  const structureSignal = clampScore(
    (h1Count === 1 ? 35 : h1Count > 1 ? 20 : 0) +
      (h2Count >= 2 ? 20 : h2Count === 1 ? 12 : 0) +
      (landmarkTagsPresent / 5) * 45,
  );

  const semanticDensity = clampScore(
    Math.min(1, semanticRatio / 0.45) * 70 + (landmarkTagsPresent / 5) * 30,
  );

  const actionability = clampScore(
    (buttonsAndForms >= 5 ? 40 : buttonsAndForms * 8) +
      (descriptiveLinks >= 5 ? 40 : descriptiveLinks * 8) +
      ($("form").length > 0 || keyLinks.length >= 3 ? 20 : 5),
  );

  const contentSignals: ContentSignals = {
    textClarity,
    structure: structureSignal,
    semanticDensity,
    actionability,
  };

  // =========================================================================
  // 10 DETERMINISTIC CHECKS (Sum of maxScore === 100)
  // =========================================================================
  const checks: ScanCheck[] = [];

  // 1. AI Crawler Policy (12 pts)
  const blockedBots = parseData.robotsPolicies.filter((p) => !p.allowed);
  const noAiHeader = Boolean(
    parseData.xRobotsTag && /noai|noimageai|noindex/i.test(parseData.xRobotsTag),
  );
  const noAiMeta = Boolean(metaRobots && /noindex|noai/i.test(metaRobots));
  let aiPolicyScore = 12;
  let aiPolicyStatus: "pass" | "warn" | "fail" = "pass";
  if (noAiHeader || noAiMeta || blockedBots.length >= 4) {
    aiPolicyScore = 2;
    aiPolicyStatus = "fail";
  } else if (blockedBots.length > 0) {
    aiPolicyScore = Math.max(4, 12 - blockedBots.length * 2);
    aiPolicyStatus = "warn";
  }
  checks.push({
    id: "ai_crawler_policy",
    label: "AI Crawler Policy (robots.txt)",
    category: "discovery",
    score: aiPolicyScore,
    maxScore: 12,
    status: aiPolicyStatus,
    summary:
      blockedBots.length === 0 && !noAiHeader && !noAiMeta
        ? "All major AI crawlers (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended) are permitted."
        : `Restricted crawlers detected: ${blockedBots.map((b) => b.bot).join(", ") || parseData.xRobotsTag || metaRobots}.`,
    fixHint:
      "Add explicit Allow rules in /robots.txt for GPTBot, OAI-SearchBot, ClaudeBot, and PerplexityBot on public marketing and documentation routes.",
  });

  // 2. /llms.txt Manifest (12 pts)
  const hasValidLlmsTxt = Boolean(
    parseData.llmsTxt &&
      parseData.llmsTxt.trim().length >= 40 &&
      /^#\s+/m.test(parseData.llmsTxt),
  );
  const llmsScore = hasValidLlmsTxt
    ? parseData.hasLlmsFullTxt
      ? 12
      : 10
    : parseData.llmsTxt
      ? 5
      : 0;
  checks.push({
    id: "llms_txt_manifest",
    label: "Agent Manifest (/llms.txt)",
    category: "discovery",
    score: llmsScore,
    maxScore: 12,
    status: hasValidLlmsTxt ? "pass" : parseData.llmsTxt ? "warn" : "fail",
    summary: hasValidLlmsTxt
      ? `Valid Markdown /llms.txt discovered${parseData.hasLlmsFullTxt ? " along with /llms-full.txt" : ""}.`
      : "No valid /llms.txt file found at site root — agents must guess your core pages and hierarchy.",
    fixHint:
      "Deploy the Parsory-generated /llms.txt file to your public root directory so LLM agents immediately understand your product, docs, and pricing.",
  });

  // 3. Raw HTML vs. Rendered DOM — SSR Gap (14 pts)
  let ssrScore = 14;
  let ssrStatus: "pass" | "warn" | "fail" = "pass";
  if (renderedLen < 50 && rawLen < 50) {
    ssrScore = 3;
    ssrStatus = "fail";
  } else if (ssrRetentionRatio < 0.25) {
    ssrScore = 2;
    ssrStatus = "fail";
  } else if (ssrRetentionRatio < 0.65) {
    ssrScore = 8;
    ssrStatus = "warn";
  }
  checks.push({
    id: "ssr_hydration_gap",
    label: "SSR Content Availability (Raw vs. Hydrated DOM)",
    category: "rendering",
    score: ssrScore,
    maxScore: 14,
    status: ssrStatus,
    summary: `Raw HTTP HTML contains ${Math.round(ssrRetentionRatio * 100)}% of rendered text (${rawLen.toLocaleString()} raw chars vs ${renderedLen.toLocaleString()} hydrated chars).`,
    fixHint:
      "Server-render (SSR/SSG) your primary marketing copy, headings, and pricing instead of relying on client-only JS hydration that blinds HTTP-only AI fetchers.",
  });

  // 4. WAF / Bot Challenge & TTFB Accessibility (10 pts)
  let wafScore = 10;
  let wafStatus: "pass" | "warn" | "fail" = "pass";
  if (parseData.wafOrChallengeDetected || parseData.httpStatus >= 400) {
    wafScore = 0;
    wafStatus = "fail";
  } else if (parseData.ttfbMs > 2000) {
    wafScore = 6;
    wafStatus = "warn";
  } else if (parseData.ttfbMs > 1000) {
    wafScore = 8;
    wafStatus = "pass";
  }
  checks.push({
    id: "waf_accessibility",
    label: "HTTP Access, Anti-Bot Friction & TTFB",
    category: "rendering",
    score: wafScore,
    maxScore: 10,
    status: wafStatus,
    summary: parseData.wafOrChallengeDetected
      ? `WAF/Challenge or HTTP ${parseData.httpStatus} blocked automated agent perception (TTFB ${parseData.ttfbMs}ms).`
      : `Clean HTTP ${parseData.httpStatus} response with ${parseData.ttfbMs}ms TTFB and no CAPTCHA/WAF wall.`,
    fixHint:
      "Allow verified AI search/retrieval user-agents through your WAF/CDN on public content pages and keep TTFB under 800ms via edge caching.",
  });

  // 5. Schema.org Structured Data JSON-LD (12 pts)
  const schemaScore =
    jsonLd.validBlocks >= 2
      ? 12
      : jsonLd.validBlocks === 1
        ? 9
        : 0;
  checks.push({
    id: "structured_data_jsonld",
    label: "Schema.org Structured Data (JSON-LD)",
    category: "metadata",
    score: schemaScore,
    maxScore: 12,
    status:
      jsonLd.validBlocks >= 1 && jsonLd.invalidBlocks === 0
        ? "pass"
        : jsonLd.validBlocks >= 1
          ? "warn"
          : "fail",
    summary:
      jsonLd.validBlocks > 0
        ? `Found ${jsonLd.validBlocks} valid JSON-LD block(s) describing: ${jsonLd.types.join(", ") || "Structured Entity"}.`
        : "No application/ld+json Schema.org markup detected — AI systems cannot verify Organization, Product, or Pricing entities deterministically.",
    fixHint:
      "Embed the Parsory Headless Kit schema-org.jsonld snippet inside your <head> with Organization, WebSite, and SoftwareApplication/Product graphs.",
  });

  // 6. Core Metadata Integrity (10 pts)
  const coreMetaCount = [
    hasTitle,
    Boolean(description),
    hasCanonical,
    hasOpenGraph,
  ].filter(Boolean).length;
  const coreMetaScore = Math.round((coreMetaCount / 4) * 10);
  checks.push({
    id: "core_metadata_integrity",
    label: "Title, Description, Canonical & OpenGraph",
    category: "metadata",
    score: coreMetaScore,
    maxScore: 10,
    status: coreMetaCount === 4 ? "pass" : coreMetaCount >= 2 ? "warn" : "fail",
    summary: `${coreMetaCount}/4 core metadata signals present (Title: ${hasTitle ? "OK" : "Missing"}, Description: ${description ? "OK" : "Missing"}, Canonical: ${hasCanonical ? "OK" : "Missing"}, OpenGraph: ${hasOpenGraph ? "OK" : "Missing"}).`,
    fixHint:
      "Ensure every indexable page emits a unique <title>, meta description (50-160 chars), absolute <link rel=\"canonical\">, and OpenGraph tags.",
  });

  // 7. Semantic Landmark Ratio vs div-Soup (10 pts)
  const semanticCheckScore = clampScore((semanticDensity / 100) * 10, 0, 10);
  checks.push({
    id: "semantic_landmark_ratio",
    label: "Semantic Landmarks vs. Div Density",
    category: "semantics",
    score: semanticCheckScore,
    maxScore: 10,
    status:
      semanticCheckScore >= 7
        ? "pass"
        : semanticCheckScore >= 4
          ? "warn"
          : "fail",
    summary: `Detected ${landmarkTagsPresent}/5 key landmarks (main, header, nav, footer, section/article) with ${Math.round(semanticRatio * 100)}% semantic-to-container tag ratio.`,
    fixHint:
      "Wrap primary content in <main>, navigation in <nav>, distinct sections in <section>/<article>, and minimize deeply nested unlabelled <div> wrappers.",
  });

  // 8. Heading Hierarchy (7 pts)
  const headingScore =
    h1Count === 1 && h2Count >= 1
      ? 7
      : h1Count >= 1
        ? 4
        : 0;
  checks.push({
    id: "heading_hierarchy",
    label: "Document Heading Hierarchy (H1–H3)",
    category: "semantics",
    score: headingScore,
    maxScore: 7,
    status: headingScore === 7 ? "pass" : headingScore >= 4 ? "warn" : "fail",
    summary: `Found ${h1Count} <h1> and ${h2Count} <h2> headings (${headings.length} total H1–H3 outline nodes).`,
    fixHint:
      "Use exactly one descriptive <h1> capturing the core value proposition followed by logical <h2>/<h3> section headings.",
  });

  // Open Agent-Web Protocol Signals, Stack Fingerprinting & Capabilities
  const contentSignal: ContentSignalPolicy =
    parseData.contentSignal ?? parseContentSignalPolicy(parseData.robotsTxt);
  const agentLinkRelations = parseData.agentLinkRelations ?? [];
  const discoveredRoutes = parseData.discoveredRoutes ?? [];
  const { hasWebMcp, commerceProtocols } = detectWebMcpAndCommerce(
    html,
    parseData.responseHeaders,
  );
  const detectedStack = detectStack(
    parseData.rawHtml,
    perceiveData.renderedHtml || parseData.rawHtml,
    ssrRetentionRatio,
  );

  const openProtocols: OpenProtocolSignals = {
    hasMcpServerCard: Boolean(parseData.hasMcpServerCard),
    hasLegacyMcpJson: Boolean(parseData.hasMcpManifest),
    hasAgentCard: Boolean(parseData.hasAgentCard),
    hasApiCatalog: Boolean(parseData.hasApiCatalog),
    hasAgentSkills: Boolean(parseData.hasAgentSkills),
    hasOpenApiSpec: Boolean(parseData.hasOpenApiSpec),
    hasAgentLinkHeaders: agentLinkRelations.length > 0,
    agentLinkRelations,
    contentSignal,
    hasWebMcp,
    hasPotentialActions: jsonLd.potentialActions.length > 0,
    commerceProtocols,
  };

  const capabilities = detectCapabilities({
    $,
    keyLinks,
    discoveredRoutes,
    jsonLd,
    openProtocols,
  });

  const hasAnyAgentManifest =
    openProtocols.hasMcpServerCard ||
    openProtocols.hasLegacyMcpJson ||
    openProtocols.hasApiCatalog ||
    openProtocols.hasAgentCard ||
    openProtocols.hasAgentSkills ||
    openProtocols.hasOpenApiSpec;

  const hasLabeledSemanticForm =
    $("form input[aria-label], form input[name], form label").length > 0;

  // 9. Sitemap, Open Agent-Web Protocols & Operability Signals (6 pts — zero score inflation!)
  let discoveryScore = 0;
  if (parseData.hasSitemapXml) discoveryScore += 2;
  if (hasAnyAgentManifest) discoveryScore += 2;
  if (
    parseData.supportsMarkdownAccept ||
    openProtocols.hasAgentLinkHeaders ||
    openProtocols.contentSignal.present
  ) {
    discoveryScore += 1;
  }
  if (
    openProtocols.hasPotentialActions ||
    openProtocols.hasWebMcp ||
    hasLabeledSemanticForm
  ) {
    discoveryScore += 1;
  }
  checks.push({
    id: "agent_discovery_files",
    label: "Open Agent-Web Protocols (MCP, API Catalog, Markdown & Actions)",
    category: "discovery",
    score: Math.min(6, discoveryScore),
    maxScore: 6,
    status:
      discoveryScore >= 5 ? "pass" : discoveryScore >= 3 ? "warn" : "fail",
    summary: [
      `sitemap.xml: ${parseData.hasSitemapXml ? "Found" : "Missing"}`,
      `MCP/API Catalog: ${hasAnyAgentManifest ? "Found" : "None"}`,
      `Markdown/Link/Content-Signal: ${parseData.supportsMarkdownAccept || openProtocols.hasAgentLinkHeaders || openProtocols.contentSignal.present ? "Detected" : "HTML only"}`,
      `Actions/WebMCP: ${openProtocols.hasPotentialActions || openProtocols.hasWebMcp ? "Structured" : hasLabeledSemanticForm ? "Form only" : "None"}`,
    ].join(" · "),
    fixHint:
      "Publish /.well-known/mcp/server-card.json, /.well-known/api-catalog, RFC 8288 Link headers, Content-Signal in robots.txt, and Accept: text/markdown middleware via the Parsory Headless Transformation Kit.",
  });

  // 10. Token & Readability Signal Efficiency (7 pts)
  const tokenEfficiencyScore =
    effectiveText.length >= 250 && tokenEstimate <= 25_000
      ? 7
      : effectiveText.length >= 80
        ? 4
        : 1;
  checks.push({
    id: "token_signal_efficiency",
    label: "Readable Signal Density & Token Budget",
    category: "signals",
    score: tokenEfficiencyScore,
    maxScore: 7,
    status:
      tokenEfficiencyScore >= 6
        ? "pass"
        : tokenEfficiencyScore >= 4
          ? "warn"
          : "fail",
    summary: `Extracted ~${tokenEstimate.toLocaleString()} clean content tokens (${effectiveText.length.toLocaleString()} chars) across ${perceiveData.nodeCount.toLocaleString()} DOM nodes.`,
    fixHint:
      "Keep primary copy concise, scannable, and high-signal so LLM context windows extract core facts without wading through repetitive boilerplate.",
  });

  const agentReadabilityScore = clampScore(
    checks.reduce((acc, c) => acc + c.score, 0),
  );

  // 3-Pillar Deterministic Scores (0-100 each)
  const perceptionRaw = aiPolicyScore + ssrScore + wafScore; // max 36
  const structureRaw =
    schemaScore +
    coreMetaScore +
    semanticCheckScore +
    headingScore +
    tokenEfficiencyScore; // max 46
  const callableCount = capabilities.filter((c) => c.machineCallable).length;
  const callableBonus =
    capabilities.length > 0
      ? (callableCount / capabilities.length) * 20
      : hasAnyAgentManifest
        ? 10
        : 0;
  const protocolCoverageCount = [
    openProtocols.hasMcpServerCard || openProtocols.hasLegacyMcpJson,
    openProtocols.hasApiCatalog || openProtocols.hasOpenApiSpec,
    openProtocols.hasAgentLinkHeaders,
    openProtocols.contentSignal.present,
    parseData.supportsMarkdownAccept,
  ].filter(Boolean).length;
  const operabilityRaw =
    ((llmsScore + Math.min(6, discoveryScore)) / 18) * 60 +
    (protocolCoverageCount / 5) * 20 +
    callableBonus;

  const pillars: PillarScores = {
    perception: clampScore((perceptionRaw / 36) * 100),
    structure: clampScore((structureRaw / 46) * 100),
    operability: clampScore(operabilityRaw),
  };

  // Deterministic Generative-UI / Smart-Glasses Buyer Lens Preview (strictly grounded in measured data)
  const discoveredPrice =
    jsonLd.pricingSignals[0] ??
    discoveredRoutes.find((r) => r.detectedPrice)?.detectedPrice ??
    null;

  const blindSpots: string[] = [];
  if (ssrRetentionRatio < 0.65) {
    const hydrationLabel =
      detectedStack === "unknown" ? "client-rendered" : detectedStack;
    blindSpots.push(
      `Raw HTTP exposes only ${Math.round(ssrRetentionRatio * 100)}% of rendered copy (${hydrationLabel} hydration gap)`,
    );
  }
  if (blockedBots.length > 0 || noAiHeader || noAiMeta) {
    blindSpots.push(
      `AI crawlers restricted (${blockedBots.map((b) => b.bot).slice(0, 3).join(", ") || "robots header"})`,
    );
  }
  if (!hasValidLlmsTxt) {
    blindSpots.push("No /llms.txt index — agents must guess core pages and pricing");
  }
  if (jsonLd.pricingSignals.length === 0) {
    blindSpots.push("No verified Schema.org Offer price in JSON-LD (risk of price hallucination)");
  }
  if (!hasAnyAgentManifest) {
    blindSpots.push("Zero MCP Server Card, API Catalog, or OpenAPI endpoints exposed");
  }
  if (!parseData.supportsMarkdownAccept && !openProtocols.hasAgentLinkHeaders) {
    blindSpots.push("HTML-only responses (no Accept: text/markdown or RFC 8288 agent Link headers)");
  }

  const suggestedTools: string[] = ["get_product_overview"];
  if (capabilities.some((c) => c.kind === "pricing") || discoveredPrice) {
    suggestedTools.push("get_pricing_plans");
  }
  if (capabilities.some((c) => c.kind === "search")) {
    suggestedTools.push("search_catalog");
  }
  if (capabilities.some((c) => c.kind === "docs")) {
    suggestedTools.push("query_documentation");
  }
  if (capabilities.some((c) => c.kind === "booking")) {
    suggestedTools.push("check_availability");
  }
  if (suggestedTools.length < 3) {
    suggestedTools.push("list_key_sections");
  }

  const summaryExcerpt = (
    description ||
    readable.excerpt ||
    effectiveText.slice(0, 280)
  ).trim();

  const agentConfidence: GenerativeUiPreview["before"]["agentConfidence"] =
    pillars.perception >= 80 && pillars.structure >= 75 && pillars.operability >= 65
      ? "high"
      : pillars.perception >= 55 && pillars.structure >= 50
        ? "medium"
        : "low";

  const generativeUiPreview: GenerativeUiPreview = {
    detectedStack,
    before: {
      agentConfidence,
      visibleSummary:
        ssrRetentionRatio < 0.25
          ? `HTTP-only agents see an almost empty ${detectedStack === "unknown" ? "JavaScript" : detectedStack} shell (${rawLen} raw chars).`
          : summaryExcerpt.slice(0, 180) || `Fragmented HTML extracted from ${parseData.normalizedDomain}.`,
      detectedPrice: jsonLd.pricingSignals[0] ?? null,
      callableActionsCount: callableCount,
      blindSpots: blindSpots.slice(0, 4),
    },
    after: {
      headline: title || orgName || parseData.normalizedDomain,
      verifiedPrice: discoveredPrice,
      suggestedTools: suggestedTools.slice(0, 4),
      bridgeSummary: `Host-agnostic headless layer for ${parseData.normalizedDomain}${detectedStack === "unknown" ? "" : ` (${detectedStack})`}: verified Schema.org @graph, /llms.txt, /.well-known/mcp/server-card.json, RFC 8288 Link headers & ${suggestedTools.length} read-only MCP tools — zero visual frontend changes.`,
    },
  };

  const machineOutputJson: MachineOutputJson = {
    parsoryVersion: "1.1.0",
    scannedAt: new Date().toISOString(),
    url: parseData.finalUrl,
    domain: parseData.normalizedDomain,
    title,
    description,
    canonicalUrl,
    language: lang,
    scores: {
      agentReadability: agentReadabilityScore,
      metadataIntegrity: metadataIntegrityScore,
    },
    pillars,
    detectedStack,
    openProtocols,
    discoveredRoutes,
    capabilities,
    generativeUiPreview,
    signals: contentSignals,
    telemetry: {
      ttfbMs: parseData.ttfbMs,
      httpStatus: parseData.httpStatus,
      nodeCount: perceiveData.nodeCount,
      tokenEstimate,
      rawTextLength: rawLen,
      renderedTextLength: renderedLen,
      ssrRetentionRatio: Number(ssrRetentionRatio.toFixed(3)),
      wafOrChallengeDetected: parseData.wafOrChallengeDetected,
      supportsMarkdownAccept: parseData.supportsMarkdownAccept,
      hasLlmsTxt: hasValidLlmsTxt,
      hasLlmsFullTxt: parseData.hasLlmsFullTxt,
      hasSitemapXml: parseData.hasSitemapXml,
      hasAgentManifest: hasAnyAgentManifest,
      hasMcpServerCard: openProtocols.hasMcpServerCard,
      hasAgentCard: openProtocols.hasAgentCard,
      hasApiCatalog: openProtocols.hasApiCatalog,
      hasAgentSkills: openProtocols.hasAgentSkills,
      hasAgentLinkHeaders: openProtocols.hasAgentLinkHeaders,
      hasContentSignal: openProtocols.contentSignal.present,
      hasPotentialActions: openProtocols.hasPotentialActions,
      hasWebMcp: openProtocols.hasWebMcp,
    },
    aiCrawlerPolicy: parseData.robotsPolicies,
    entities,
    schemaTypes: jsonLd.types,
    headings: headings.slice(0, 15),
    keyLinks: keyLinks.slice(0, 15),
    summaryExcerpt,
  };

  const generatedLlmsTxt = synthesizeLlmsTxt({
    title: title || parseData.normalizedDomain,
    domain: parseData.normalizedDomain,
    url: parseData.finalUrl,
    description: summaryExcerpt,
    headings,
    keyLinks,
    entities,
    schemaTypes: jsonLd.types,
    discoveredRoutes,
    capabilities,
  });

  return {
    agentReadabilityScore,
    metadataIntegrityScore,
    checks,
    metadataChecks,
    entities,
    contentSignals,
    machineOutputJson,
    generatedLlmsTxt,
  };
}
