import JSZip from "jszip";
import type { ScanResult } from "@/types/scan";

function buildSchemaJsonLd(scan: ScanResult): string {
  const domain = scan.normalizedDomain;
  const orgName =
    scan.entities?.find((e) => e.type === "Organization")?.label || domain;
  const productName =
    scan.entities?.find((e) => e.type === "Product")?.label ||
    scan.machineOutputJson?.title ||
    orgName;
  const description =
    scan.machineOutputJson?.description ||
    scan.machineOutputJson?.summaryExcerpt ||
    `${orgName} official website.`;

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
        "@id": `${scan.targetUrl}#webpage`,
        url: scan.targetUrl,
        name: productName,
        description,
        isPartOf: { "@id": `https://${domain}/#website` },
      },
    ],
  };

  return JSON.stringify(graph, null, 2) + "\n";
}

function buildRobotsAiPatch(scan: ScanResult): string {
  const domain = scan.normalizedDomain;
  return `# Parsory AI-Agent Friendly robots.txt Patch for ${domain}
# Append or merge into https://${domain}/robots.txt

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
  const domain = scan.normalizedDomain;
  const failedOrWarn = (scan.checks ?? []).filter((c) => c.status !== "pass");
  const passed = (scan.checks ?? []).filter((c) => c.status === "pass");

  const lines: string[] = [
    `# Parsory AI-IDE Fix Prompt for ${domain}`,
    "",
    `> Copy & paste this prompt directly into Cursor, Claude Code, Antigravity, or VS Code Copilot to resolve every agent-readability issue detected on **${scan.targetUrl}**.`,
    "",
    "## Current Parsory Telemetry",
    `- **Target URL**: ${scan.targetUrl}`,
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
        `### ${idx + 1}. [${check.status.toUpperCase()}] ${check.label} (${check.score}/${check.maxScore} pts)`,
      );
      lines.push(`- **Finding**: ${check.summary}`);
      lines.push(`- **Required Fix**: ${check.fixHint}`);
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
  lines.push("");
  lines.push("## Verification Step");
  lines.push(
    `After deploying these changes, re-scan **${scan.targetUrl}** on https://parsory.com to confirm your Agent Readability Score reaches 90+/100.`,
  );
  lines.push("");

  return lines.join("\n");
}

export async function generateFixPackZip(scan: ScanResult): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const safeDomain = scan.normalizedDomain.replace(/[^a-z0-9.-]/gi, "-");
  const zip = new JSZip();

  zip.file(
    "llms.txt",
    scan.generatedLlmsTxt ||
      `# ${scan.normalizedDomain}\n\n> Agent index for ${scan.targetUrl}\n`,
  );
  zip.file("schema-org.jsonld", buildSchemaJsonLd(scan));
  zip.file("robots-ai-patch.txt", buildRobotsAiPatch(scan));
  zip.file("AI_IDE_FIX_PROMPT.md", buildAiIdeFixPrompt(scan));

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
