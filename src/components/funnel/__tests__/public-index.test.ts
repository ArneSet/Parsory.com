import { describe, expect, it } from "vitest";
import {
  rankPublicIndex,
  toPublicIndexEntry,
  type PublicIndexEntry,
  type PublicIndexRow,
} from "../public-index";

function row(overrides: Partial<PublicIndexRow> = {}): PublicIndexRow {
  return {
    id: "scan-1",
    normalizedDomain: "example.com",
    agentReadabilityScore: 41,
    metadataIntegrityScore: 50,
    nodeCount: 120,
    completedAt: new Date("2026-11-29T12:00:00Z"),
    telemetry: { ssrRetentionRatio: 0.171, hasLlmsTxt: false },
    crawlerPolicy: [
      { bot: "GPTBot", allowed: true, rule: "Allow: /" },
      { bot: "ClaudeBot", allowed: false, rule: "Disallow: /" },
    ],
    ...overrides,
  };
}

describe("toPublicIndexEntry", () => {
  it("maps telemetry and crawler policy from the JSONB fragments", () => {
    const entry = toPublicIndexEntry(row());
    expect(entry.ssrRetention).toBeCloseTo(0.171);
    expect(entry.hasLlmsTxt).toBe(false);
    expect(entry.crawlers).toEqual({ allowed: 1, total: 2 });
  });

  it("clamps the SSR ratio to 0..1", () => {
    expect(toPublicIndexEntry(row({ telemetry: { ssrRetentionRatio: 1.4 } })).ssrRetention).toBe(1);
    expect(toPublicIndexEntry(row({ telemetry: { ssrRetentionRatio: -2 } })).ssrRetention).toBe(0);
  });

  it("turns missing or malformed telemetry into nulls instead of throwing", () => {
    const entry = toPublicIndexEntry(row({ telemetry: null, crawlerPolicy: { GPTBot: true } }));
    expect(entry.ssrRetention).toBeNull();
    expect(entry.hasLlmsTxt).toBeNull();
    expect(entry.crawlers).toBeNull();

    const strings = toPublicIndexEntry(row({ telemetry: { ssrRetentionRatio: "0.5", hasLlmsTxt: "yes" } }));
    expect(strings.ssrRetention).toBeNull();
    expect(strings.hasLlmsTxt).toBeNull();
  });

  it("skips crawler rules without a boolean verdict", () => {
    const entry = toPublicIndexEntry(row({ crawlerPolicy: [{ bot: "GPTBot" }, { bot: "ClaudeBot", allowed: true }] }));
    expect(entry.crawlers).toEqual({ allowed: 1, total: 1 });
  });
});

describe("rankPublicIndex", () => {
  const entry = (domain: string, score: number | null, id = domain): PublicIndexEntry =>
    toPublicIndexEntry(row({ id, normalizedDomain: domain, agentReadabilityScore: score }));

  it("keeps one row per domain (the first, most recent one)", () => {
    const ranked = rankPublicIndex([entry("a.com", 50, "new"), entry("a.com", 90, "old"), entry("b.com", 70)]);
    expect(ranked.map((item) => item.id)).toEqual(["b.com", "new"]);
  });

  it("ranks by score, then recency", () => {
    const ranked = rankPublicIndex([entry("first.com", 60), entry("second.com", 98), entry("third.com", 60), entry("none.com", null)]);
    expect(ranked.map((item) => item.normalizedDomain)).toEqual(["second.com", "first.com", "third.com", "none.com"]);
  });
});
