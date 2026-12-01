import { describe, expect, it } from "vitest";
import type { ScanResult } from "@/types/scan";
import { ALL_DOMAINS, defaultDomainFilter, describeTrend, domainOptions, trendPoints } from "../history-model";

type Scan = Pick<ScanResult, "id" | "normalizedDomain" | "status" | "agentReadabilityScore" | "createdAt" | "completedAt">;

function scan(id: string, domain: string, score: number | null, day: number, status: Scan["status"] = "completed"): Scan {
  const at = `2026-11-${String(day).padStart(2, "0")}T12:00:00.000Z`;
  return {
    id,
    normalizedDomain: domain,
    status,
    agentReadabilityScore: score,
    createdAt: at,
    completedAt: status === "completed" ? at : null,
  };
}

const history: Scan[] = [
  scan("s1", "stripe.com", 72, 1),
  scan("s2", "example.com", 41, 2),
  scan("s3", "stripe.com", 80, 3),
  scan("s4", "linear.app", 90, 4),
  scan("s5", "stripe.com", 86, 5),
  scan("s6", "linear.app", null, 6, "failed"),
];

describe("domain filter", () => {
  it("ranks domains by scored scans, then recency", () => {
    expect(domainOptions(history).map((option) => [option.domain, option.total, option.scored])).toEqual([
      ["stripe.com", 3, 3],
      ["linear.app", 2, 1],
      ["example.com", 1, 1],
    ]);
  });

  it("defaults to the most-scanned domain only when it has a real trend", () => {
    expect(defaultDomainFilter(domainOptions(history))).toBe("stripe.com");
    expect(defaultDomainFilter(domainOptions([scan("a", "a.com", 50, 1), scan("b", "b.com", 60, 2)]))).toBe(ALL_DOMAINS);
    expect(defaultDomainFilter([])).toBe(ALL_DOMAINS);
  });
});

describe("trendPoints", () => {
  it("keeps one domain's scored scans in time order", () => {
    expect(trendPoints(history, "stripe.com").map((point) => point.score)).toEqual([72, 80, 86]);
  });

  it("lists every domain's scored scans for the all-domains view", () => {
    expect(trendPoints(history, ALL_DOMAINS).map((point) => point.domain)).toEqual([
      "stripe.com",
      "example.com",
      "stripe.com",
      "linear.app",
      "stripe.com",
    ]);
  });

  it("caps the series to the most recent window", () => {
    expect(trendPoints(history, ALL_DOMAINS, 2).map((point) => point.id)).toEqual(["s4", "s5"]);
  });
});

describe("describeTrend", () => {
  it("summarises the change across a single-domain series", () => {
    expect(describeTrend(trendPoints(history, "stripe.com"))).toEqual({ delta: 14, text: "+14 pts over 3 scans" });
    expect(describeTrend(trendPoints(history, "example.com"))).toBeNull();
  });
});
