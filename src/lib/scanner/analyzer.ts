import * as cheerio from "cheerio";
import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import type {
  ContentSignals,
  EntityItem,
  MachineOutputJson,
  MetadataChecks,
  ScanCheck,
} from "@/types/scan";
import type {
  AnalyzeStageOutput,
  ParseStageOutput,
  PerceiveStageOutput,
} from "./types";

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

function synthesizeLlmsTxt(params: {
  title: string;
  domain: string;
  url: string;
  description: string;
  headings: Array<{ level: number; text: string }>;
  keyLinks: Array<{ label: string; href: string }>;
  entities: EntityItem[];
  schemaTypes: string[];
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

  if (params.headings.length > 0) {
    lines.push("## Key Sections");
    for (const h of params.headings.slice(0, 10)) {
      lines.push(`- ${"#".repeat(Math.min(h.level, 3))} ${h.text}`);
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
      "Embed the Parsory Fix-Pack schema-org.jsonld snippet inside your <head> with Organization, WebSite, and SoftwareApplication/Product graphs.",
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

  // 9. Sitemap, MCP / OpenAPI & Markdown Negotiation (6 pts)
  let discoveryScore = 0;
  if (parseData.hasSitemapXml) discoveryScore += 3;
  if (parseData.hasMcpManifest || parseData.hasOpenApiSpec) discoveryScore += 2;
  if (parseData.supportsMarkdownAccept) discoveryScore += 1;
  // Give credit when sitemap is present even if site isn't an API/MCP provider
  if (parseData.hasSitemapXml && discoveryScore === 3) discoveryScore = 4;
  checks.push({
    id: "agent_discovery_files",
    label: "Sitemap, MCP/OpenAPI & Markdown Support",
    category: "discovery",
    score: Math.min(6, discoveryScore),
    maxScore: 6,
    status:
      discoveryScore >= 4 ? "pass" : discoveryScore >= 2 ? "warn" : "fail",
    summary: [
      `sitemap.xml: ${parseData.hasSitemapXml ? "Found" : "Missing"}`,
      `MCP/OpenAPI: ${parseData.hasMcpManifest || parseData.hasOpenApiSpec ? "Found" : "None"}`,
      `Accept: text/markdown: ${parseData.supportsMarkdownAccept ? "Supported" : "HTML only"}`,
    ].join(" · "),
    fixHint:
      "Publish an up-to-date /sitemap.xml and optionally expose /.well-known/mcp.json or Markdown content negotiation for coding and research agents.",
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

  const summaryExcerpt = (
    description ||
    readable.excerpt ||
    effectiveText.slice(0, 280)
  ).trim();

  const machineOutputJson: MachineOutputJson = {
    parsoryVersion: "1.0.0",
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
      hasAgentManifest: parseData.hasMcpManifest || parseData.hasOpenApiSpec,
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
