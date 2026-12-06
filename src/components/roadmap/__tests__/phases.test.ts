import { describe, expect, it } from "vitest";
import {
  liveFrontierIndex, phaseIndexFromHash, ROADMAP_ARC, ROADMAP_COPY, ROADMAP_PHASE_COUNT, ROADMAP_PHASES,
  roadmapPhaseAnchor, roadmapSpan, type RoadmapPhase,
} from "../phases";

const copyOf = (phase: RoadmapPhase) => [phase.title, phase.thesis, ...phase.deliverables].join(" ");
const phaseAt = (index: number) => ROADMAP_PHASES[index]!;
const pageCopy = [
  ROADMAP_COPY.eyebrow, ROADMAP_COPY.headline, ROADMAP_COPY.lede, ROADMAP_COPY.hint, ROADMAP_COPY.exit.eyebrow,
  ROADMAP_COPY.exit.headline, ROADMAP_COPY.exit.body, ROADMAP_COPY.exit.primary.label, ROADMAP_COPY.exit.secondary.label,
].join(" ");
const everything = [
  pageCopy,
  ...ROADMAP_PHASES.map((phase) => [phase.statusLabel, phase.arc, phase.arcDetail, copyOf(phase)].join(" ")),
].join(" ");

describe("roadmap phases", () => {
  it("runs the six stages from what ships today to the open horizon", () => {
    expect(ROADMAP_PHASE_COUNT).toBe(ROADMAP_PHASES.length);
    expect(ROADMAP_PHASES.map((phase) => `${phase.version} · ${phase.horizon} · ${phase.statusLabel}`)).toEqual([
      "v1.0 · Dec 2026 · Shipping now",
      "v1.1 · Q1 2027 · Next",
      "v1.2 · Q2 2027 · Planned",
      "v2.0 · H2 2027 · Planned",
      "v2.5 · H1 2028 · Planned",
      "v3.0 · 2028+ · Horizon",
    ]);
    expect(ROADMAP_PHASES.map((phase) => phase.status)).toEqual(["live", "next", "planned", "planned", "planned", "horizon"]);
    expect(ROADMAP_PHASES.map((phase) => phase.title)).toEqual([
      "The Headless Surface Compiler",
      "Deep Crawl, Benchmarks & Drift Governance",
      "Your Domain, Your Telemetry, Your Stack",
      "Business & Agency Infrastructure",
      "The Action & Permission Layer",
      "The Post-Browser Era & Agentic Commerce Bridge",
    ]);
  });

  it("spells the master arc, one keyword per stage", () => {
    expect(ROADMAP_ARC).toEqual(["Perceive", "Guard", "Own", "Scale", "Operate", "Transact"]);
    for (const phase of ROADMAP_PHASES) expect(phase.arcDetail.startsWith(phase.arc), phase.version).toBe(true);
  });

  it("dates everything that is in production today into v1.0, in step with /pricing", () => {
    const shipping = copyOf(phaseAt(0));
    for (const feature of [
      "Dual-Fetch", "3-Pillar", "Content-Signal", "RFC 8288", "MCP Server Card", "RFC 9727", "Agent Skills", "10-file",
      "SHA-256", "llms.txt", "mcp-server-starter.ts", "MANIFEST.sha256", "/api/surface/<domain>/mcp", "weekly Pro drift rescans",
      "Generative-UI Buyer Lens", "POST /api/mcp", "POST /api/v1/scan",
    ]) {
      expect(shipping, feature).toContain(feature);
    }
    // None of it may reappear as a promise for later.
    const later = ROADMAP_PHASES.slice(1).map(copyOf).join(" ");
    expect(later).not.toMatch(/Remote MCP|Buyer Lens|Headless Kit|Server Card|3-Pillar|Content-Signal|Dual-Fetch/);
  });

  it("places each upcoming deliverable in its own stage", () => {
    const expectations: Array<[index: number, patterns: RegExp[]]> = [
      [1, [/deep crawl/i, /25 key routes/, /`\/pricing`.*`\/docs`.*`\/features`.*`\/products`/, /drift alerts/i,
        /email, Slack and webhook/, /regression diffs/i, /`parsory-check`/, /competitor perception benchmarking/i]],
      [2, [/`mcp\.yourdomain\.com`/, /CNAME/, /citation and tool-call telemetry/i, /Claude, ChatGPT, Perplexity and Copilot/,
        /Shopify, WooCommerce, Shopware and Webflow/]],
      [3, [/25\+ domains/, /custom B2B scale/, /team API keys/i, /shared governance/i, /white-label/i, /EU multi-region edge clusters/]],
      [4, [/schema-validated/i, /availability checks/, /booking/, /lead qualification/, /support lookup/, /checkout handoff/,
        /OAuth 2\.1/, /signed requests/, /human-in-the-loop/, /OpenAPI, GraphQL and webhook/]],
      [5, [/`x402`, `UCP`, `ACP`/, /machine-assisted transactions/, /smart-glasses, voice and ambient OS/i, /Generative-UI surface descriptors/]],
    ];
    for (const [index, patterns] of expectations) {
      for (const pattern of patterns) expect(copyOf(phaseAt(index)), `${phaseAt(index).version} ${pattern}`).toMatch(pattern);
    }
  });

  it("reads v3.0 as an open frontier, never as an endpoint", () => {
    const last = phaseAt(ROADMAP_PHASE_COUNT - 1);
    expect(last.status).toBe("horizon");
    expect(last.statusLabel).toBe("Horizon");
    expect(ROADMAP_COPY.exit.eyebrow).toBe("Beyond v3.0");
    expect(ROADMAP_COPY.exit.headline).toBe("Built for what comes next.");
    expect(ROADMAP_COPY.exit.body).toMatch(/agent protocol, ambient OS and machine-callable surface extends from here/);
    expect(everything).not.toMatch(/north star|v4\.0|finish line|final (stage|destination|chapter)|end of the road/i);
  });

  it("hands off to the compiler and to pricing", () => {
    expect(ROADMAP_COPY.exit.primary).toEqual({ label: "Analyze a domain", href: "/" });
    expect(ROADMAP_COPY.exit.secondary).toEqual({ label: "View pricing", href: "/pricing" });
  });

  it("keeps retired names, internal vocabulary and unbacked prices off public copy", () => {
    expect(everything).not.toMatch(/agent-ready scanner|fix-pack|fix pack/i);
    expect(everything).not.toMatch(/physical intelligence|spatial intelligence|horizon 0?[34]\b/i);
    expect(everything).not.toMatch(/€|\beur\b|\$\s?\d|\b49\b/i);
  });

  it("stays free of filler, hype and emoji", () => {
    expect(everything).not.toMatch(
      /seamless|supercharg|revolution|game[- ]chang|cutting[- ]edge|next[- ]gen|world[- ]class|unleash|leverag|effortless|robust|delve|elevate|in today's|unlock the/i,
    );
    expect(everything).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u);
    // No glued sentences, no doubled spaces.
    expect(everything).not.toMatch(/[a-z]\.[A-Z]|\s{2,}/);
  });

  it("gives every stage a unique anchor, valid lights, an exhibit and at least one deliverable", () => {
    const anchors = ROADMAP_PHASES.map(roadmapPhaseAnchor);
    expect(new Set(anchors).size).toBe(ROADMAP_PHASE_COUNT);
    expect(anchors[0]).toBe("roadmap-v1-0");
    expect(new Set(ROADMAP_PHASES.map((phase) => phase.version)).size).toBe(ROADMAP_PHASE_COUNT);
    for (const phase of ROADMAP_PHASES) {
      expect(phase.accent, phase.version).toMatch(/^#[0-9A-F]{6}$/);
      if (phase.accentAlt) expect(phase.accentAlt, phase.version).toMatch(/^#[0-9A-F]{6}$/);
      expect(phase.exhibit, phase.version).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(phase.deliverables.length, phase.version).toBeGreaterThan(0);
      expect(phase.thesis.length, phase.version).toBeGreaterThan(40);
    }
  });

  it("uses the palette the brief assigns to each stage", () => {
    expect(ROADMAP_PHASES.map((phase) => phase.accent)).toEqual(["#34D399", "#6A5CFF", "#A855F7", "#D96B96", "#F59E0B", "#FF8A3D"]);
  });
});

describe("roadmap helpers", () => {
  it("reads the span off the first and last horizons", () => {
    expect(roadmapSpan()).toBe("2026 → 2028+");
    expect(ROADMAP_COPY.eyebrow).toBe("Product roadmap · 2026 → 2028+");
    const extended = [...ROADMAP_PHASES, { ...phaseAt(0), id: "v3-5", version: "v3.5", horizon: "2030" }];
    expect(roadmapSpan(extended)).toBe("2026 → 2030");
    expect(roadmapSpan([phaseAt(0)])).toBe("2026");
  });

  it("finds the live frontier wherever it moves", () => {
    expect(liveFrontierIndex()).toBe(0);
    const shipped = ROADMAP_PHASES.map((phase, index) => (index === 1 ? { ...phase, status: "live" as const } : phase));
    expect(liveFrontierIndex(shipped)).toBe(1);
    expect(liveFrontierIndex(ROADMAP_PHASES.map((phase) => ({ ...phase, status: "planned" as const })))).toBe(-1);
  });

  it("resolves deep links to their stage", () => {
    expect(phaseIndexFromHash("#roadmap-v1-0")).toBe(0);
    expect(phaseIndexFromHash("#roadmap-v3-0")).toBe(ROADMAP_PHASE_COUNT - 1);
    expect(phaseIndexFromHash("roadmap-v2-5")).toBe(4);
    expect(phaseIndexFromHash("#pricing")).toBe(-1);
    expect(phaseIndexFromHash("")).toBe(-1);
  });
});
