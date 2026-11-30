import { describe, expect, it } from "vitest";
import { getMetadataTier, getScoreTier, METADATA_TIERS, nextTierOf, SCORE_TIERS } from "../score-tier";

describe("score scales", () => {
  it("keeps the unified 85 / 65 / 45 agent-readability tiers", () => {
    expect(getScoreTier(85).label).toBe("Agent-Ready");
    expect(getScoreTier(84).label).toBe("Good");
    expect(getScoreTier(65).label).toBe("Good");
    expect(getScoreTier(45).label).toBe("Needs Signals");
    expect(getScoreTier(44).label).toBe("Agent-Blind");
  });

  it("grades metadata with its own vocabulary on the same cut points", () => {
    expect(getMetadataTier(100).label).toBe("Complete");
    expect(getMetadataTier(70).label).toBe("Partial");
    expect(getMetadataTier(45).label).toBe("Sparse");
    expect(getMetadataTier(28).label).toBe("Missing");
    expect(METADATA_TIERS.map((tier) => tier.min)).toEqual(SCORE_TIERS.map((tier) => tier.min));
    for (const tier of METADATA_TIERS) expect(tier.label).not.toMatch(/agent/i);
  });

  it("finds the next band up", () => {
    expect(nextTierOf(SCORE_TIERS, 41)?.label).toBe("Needs Signals");
    expect(nextTierOf(METADATA_TIERS, 70)?.label).toBe("Complete");
    expect(nextTierOf(SCORE_TIERS, 98)).toBeUndefined();
  });
});
