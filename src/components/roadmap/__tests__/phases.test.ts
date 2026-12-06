import { describe, expect, it } from "vitest";
import { clampPhaseIndex, ROADMAP_PHASE_COUNT, ROADMAP_PHASES, roadmapPhaseAnchor } from "../phases";

const copyOf = (index: number) => {
  const phase = ROADMAP_PHASES[index]!;
  return [phase.title, phase.thesis, ...phase.deliverables].join(" ");
};
const everything = ROADMAP_PHASES.map((_, index) => copyOf(index)).join(" ");

describe("roadmap phases", () => {
  it("runs v1.0 to v3.0 in order, one stratum each", () => {
    expect(ROADMAP_PHASE_COUNT).toBe(5);
    expect(ROADMAP_PHASES.map((phase) => `${phase.version} · ${phase.horizon} · ${phase.statusLabel}`)).toEqual([
      "v1.0 · Dec 2026 · Shipping now",
      "v1.1 · Q1 2027 · Next",
      "v1.2 · Q2 2027 · Planned",
      "v2.0 · H2 2027 · Planned",
      "v3.0 · 2028 · North Star",
    ]);
    expect(ROADMAP_PHASES.map((phase) => phase.status)).toEqual(["live", "next", "planned", "planned", "vision"]);
  });

  it("dates everything that is in production today into v1.0, in step with /pricing", () => {
    const shipping = copyOf(0);
    for (const feature of [
      "Dual-Fetch",
      "3-Pillar",
      "Content-Signal",
      "RFC 8288",
      "MCP Server Card",
      "RFC 9727",
      "Agent Skills",
      "10-file",
      "SHA-256",
      "/api/surface/<domain>/mcp",
      "Generative-UI Buyer Lens",
      "POST /api/mcp",
      "POST /api/v1/scan",
    ]) {
      expect(shipping, feature).toContain(feature);
    }
    // None of it may reappear as a promise for later.
    const later = [1, 2, 3, 4].map(copyOf).join(" ");
    expect(later).not.toMatch(/Remote MCP|Buyer Lens|Headless Kit|Server Card|3-Pillar|Content-Signal/);
  });

  it("places each upcoming milestone in its own phase", () => {
    expect(copyOf(1)).toMatch(/SocialNoob\.com.*case study/);
    expect(copyOf(1)).toMatch(/competitor benchmarking/i);
    expect(copyOf(1)).toMatch(/drift alerts/i);
    expect(copyOf(1)).toMatch(/regression diffs/i);
    expect(copyOf(2)).toContain("mcp.yourdomain.com");
    expect(copyOf(2)).toMatch(/citation and retrieval telemetry/i);
    expect(copyOf(2)).toMatch(/Shopify, WooCommerce and Shopware/);
    expect(copyOf(3)).toMatch(/25\+ domains/);
    expect(copyOf(3)).toMatch(/white-label compliance reports/i);
    expect(copyOf(3)).toMatch(/EU multi-region/);
    expect(copyOf(4)).toMatch(/x402.*UCP.*ACP/);
    expect(copyOf(4)).toMatch(/smart-glasses/i);
  });

  it("keeps internal horizon vocabulary and the retired category off public copy", () => {
    expect(everything).not.toMatch(/physical intelligence|spatial intelligence|horizon 0?[34]\b/i);
    expect(everything).not.toMatch(/agent-ready scanner|fix-pack/i);
  });

  it("gives every phase a unique anchor and a valid tint", () => {
    const anchors = ROADMAP_PHASES.map(roadmapPhaseAnchor);
    expect(new Set(anchors).size).toBe(ROADMAP_PHASE_COUNT);
    expect(anchors[0]).toBe("roadmap-v1-0");
    for (const phase of ROADMAP_PHASES) expect(phase.accent).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe("clampPhaseIndex", () => {
  it("always yields a phase the horizon can focus", () => {
    expect(clampPhaseIndex(-3)).toBe(0);
    expect(clampPhaseIndex(2.4)).toBe(2);
    expect(clampPhaseIndex(99)).toBe(ROADMAP_PHASE_COUNT - 1);
    expect(clampPhaseIndex(Number.NaN)).toBe(0);
  });
});
