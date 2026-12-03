import { createHash } from "node:crypto";
import JSZip from "jszip";
import type { FixPackManifestEntry, ScanResult } from "@/types/scan";

function sanitizeScrapedText(raw: string | null | undefined, maxLen = 400): string {
  return (raw ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Serializes JSON safely for inline `<script type="application/ld+json">` embedding
 * by escaping `<`, `>`, `&`, and Unicode line separators so untrusted scraped strings
 * can never break out of `<script>` tags.
 */
export function safeJsonLdStringify(value: unknown): string {
  return JSON.stringify(value, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029") + "\n";
}

function buildSchemaJsonLd(scan: ScanResult): string {
  const domain = sanitizeScrapedText(scan.normalizedDomain, 128);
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
  const targetUrl = sanitizeScrapedText(scan.targetUrl, 512);

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `https://${domain}/#organization`,
        name: orgName,
        url: `https://${domain}`,
      },
      {
        "@type": "WebSite",
        "@id": `https://${domain}/#website`,
        url: `https://${domain}`,
        name: orgName,
        publisher: { "@id": `https://${domain}/#organization` },
      },
      {
        "@type": "WebPage",
        "@id": `${targetUrl}#webpage`,
        url: targetUrl,
        name: productName,
        description,
        isPartOf: { "@id": `https://${domain}/#website` },
      },
    ],
  };

  return safeJsonLdStringify(graph);
}

function buildRobotsAiPatch(scan: ScanResult): string {
  const domain = sanitizeScrapedText(scan.normalizedDomain, 128);
  return `# Parsory AI-Agent Friendly robots.txt Patch for ${domain}
# Append or merge into https://${domain}/robots.txt (review existing rules before deploying)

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

# Point agents to your sitemap and llms.txt index
Sitemap: https://${domain}/sitemap.xml
`;
}

function buildAiIdeFixPrompt(scan: ScanResult): string {
  const domain = sanitizeScrapedText(scan.normalizedDomain, 128);
  const targetUrl = sanitizeScrapedText(scan.targetUrl, 512);
  const failedOrWarn = (scan.checks ?? []).filter((c) => c.status !== "pass");
  const passed = (scan.checks ?? []).filter((c) => c.status === "pass");

  const lines: string[] = [
    `# Parsory AI-IDE Fix Prompt for ${domain}`,
    "",
    `> Copy & paste this prompt directly into Cursor, Claude Code, Antigravity, or VS Code Copilot to resolve every agent-readability issue detected on **${targetUrl}** — without altering your existing human visual storefront.`,
    "",
    "## Current Parsory Telemetry",
    `- **Target URL**: ${targetUrl}`,
    `- **Agent Readability Score**: ${scan.agentReadabilityScore ?? 0}/100`,
    `- **Metadata Integrity Score**: ${scan.metadataIntegrityScore ?? 0}/100`,
    `- **DOM Node Count**: ${scan.nodeCount ?? 0}`,
    `- **Passing Checks**: ${passed.length}/${scan.checks?.length ?? 10}`,
    "",
    "## Actionable Fixes Required",
    "",
  ];

  if (failedOrWarn.length === 0) {
    lines.push(
      "All 10 deterministic checks passed! Keep your `/llms.txt`, Schema.org JSON-LD, and SSR output synchronized as you ship new pages.",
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

  lines.push("## Included Drop-In Files in This Fix-Pack");
  lines.push(
    "1. `llms.txt` — Place at `/public/llms.txt` (served at `https://" +
      domain +
      "/llms.txt`).",
  );
  lines.push(
    '2. `schema-org.jsonld` — Inject inside `<head>` as `<script type="application/ld+json">...</script>`.',
  );
  lines.push(
    "3. `robots-ai-patch.txt` — Merge explicit AI crawler Allow directives into `/public/robots.txt`.",
  );
  lines.push(
    "4. `MANIFEST.sha256` — Cryptographic SHA-256 checksums for every file in this archive.",
  );
  lines.push("");
  lines.push("## Review & Verification Step");
  lines.push(
    `Review every generated file in staging before production rollout. Then re-scan **${targetUrl}** on https://parsory.com to confirm your Agent Readability Score reaches 90+/100.`,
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
  const llmsContent =
    scan.generatedLlmsTxt ||
    `# ${sanitizeScrapedText(scan.normalizedDomain, 128)}\n\n> Agent index for ${sanitizeScrapedText(scan.targetUrl, 512)}\n`;

  const coreFiles: GeneratedFixPackFile[] = [
    {
      filename: "llms.txt",
      purpose: "Machine-readable Markdown root manifest for AI agents",
      content: llmsContent,
    },
    {
      filename: "schema-org.jsonld",
      purpose: "Sanitized Schema.org Organization, WebSite & WebPage graph",
      content: buildSchemaJsonLd(scan),
    },
    {
      filename: "robots-ai-patch.txt",
      purpose: "Explicit Allow rules for GPTBot, ClaudeBot & PerplexityBot",
      content: buildRobotsAiPatch(scan),
    },
    {
      filename: "AI_IDE_FIX_PROMPT.md",
      purpose: "Drop-in remediation prompt for Cursor, Claude Code & Copilot",
      content: buildAiIdeFixPrompt(scan),
    },
  ];

  const manifestLines = coreFiles.map((file) => {
    const digest = createHash("sha256").update(file.content, "utf8").digest("hex");
    return `${digest}  ${file.filename}`;
  });

  coreFiles.push({
    filename: "MANIFEST.sha256",
    purpose: "SHA-256 integrity checksums for tamper verification",
    content: manifestLines.join("\n") + "\n",
  });

  return coreFiles;
}

export function computeFixPackManifest(scan: ScanResult): FixPackManifestEntry[] {
  return buildFixPackFiles(scan).map((file) => ({
    filename: file.filename,
    purpose: file.purpose,
    bytes: Buffer.byteLength(file.content, "utf8"),
  }));
}

export async function generateFixPackZip(scan: ScanResult): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const safeDomain = scan.normalizedDomain.replace(/[^a-z0-9.-]/gi, "-");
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
    filename: `parsory-fix-pack-${safeDomain}.zip`,
    buffer,
  };
}
