import { describe, expect, it } from "vitest";
import type { MachineOutputJson, ScanCheck } from "@/types/scan";
import {
  digestOutline,
  digestToMarkdown,
  formatMs,
  formatPercent,
  httpStatusLabel,
  httpStatusTone,
  readSsrReality,
  topBlockers,
} from "../report-model";

function check(id: string, score: number, maxScore: number, status: ScanCheck["status"]): ScanCheck {
  return { id, label: id, category: "discovery", score, maxScore, status, summary: "", fixHint: "" };
}

describe("formatPercent", () => {
  it("uses one decimal everywhere and drops a trailing .0", () => {
    expect(formatPercent(0.171)).toBe("17.1%");
    expect(formatPercent(0.983)).toBe("98.3%");
    expect(formatPercent(0.5)).toBe("50%");
    expect(formatPercent(1)).toBe("100%");
  });

  it("never rounds tiny or near-complete shares to a contradiction", () => {
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(0.0004)).toBe("<0.1%");
    expect(formatPercent(0.99996)).toBe(">99.9%");
    expect(formatPercent(Number.NaN)).toBe("0%");
  });
});

describe("readSsrReality", () => {
  it("flags a CSR blind spot below 50% retention", () => {
    const reality = readSsrReality({ rawTextLength: 156, renderedTextLength: 911, ssrRetentionRatio: 0.171 });
    expect(reality).toMatchObject({ rawChars: 156, renderedChars: 911, verdict: "fail", blindSpot: true });
    expect(reality?.jsOnlyShare).toBeCloseTo(0.829);
  });

  it("mirrors the scanner thresholds (65% pass, 25% warn)", () => {
    expect(readSsrReality({ rawTextLength: 600, renderedTextLength: 1000, ssrRetentionRatio: 0.6 })?.verdict).toBe("warn");
    expect(readSsrReality({ rawTextLength: 3375, renderedTextLength: 831, ssrRetentionRatio: 1 })).toMatchObject({
      verdict: "pass",
      blindSpot: false,
    });
  });

  it("treats a nearly empty page as a failure, not a blind spot", () => {
    expect(readSsrReality({ rawTextLength: 10, renderedTextLength: 20, ssrRetentionRatio: 0.5 })).toMatchObject({
      verdict: "fail",
      blindSpot: false,
    });
  });

  it("returns null for missing telemetry", () => {
    expect(readSsrReality(null)).toBeNull();
    expect(readSsrReality({ rawTextLength: 10 })).toBeNull();
  });
});

describe("telemetry formatting", () => {
  it("labels HTTP statuses", () => {
    expect(httpStatusLabel(200)).toBe("200 OK");
    expect(httpStatusLabel(503)).toBe("503 Unavailable");
    expect(httpStatusLabel(599)).toBe("599");
    expect(httpStatusTone(200)).toBe("pass");
    expect(httpStatusTone(301)).toBe("info");
    expect(httpStatusTone(403)).toBe("fail");
  });

  it("formats durations", () => {
    expect(formatMs(47)).toBe("47 ms");
    expect(formatMs(1240)).toBe("1.24 s");
    expect(formatMs(-1)).toBe("—");
  });
});

describe("topBlockers", () => {
  it("ranks failing checks by points lost, stable within ties, skipping passes", () => {
    const ranked = topBlockers([
      check("a", 10, 12, "warn"),
      check("b", 0, 14, "fail"),
      check("c", 12, 12, "pass"),
      check("d", 0, 2, "fail"),
      check("e", 7, 10, "warn"),
      check("f", 8, 10, "warn"),
    ]);
    // b loses 14, e 3; a, d and f tie at 2 and keep their original order.
    expect(ranked.map((item) => item.id)).toEqual(["b", "e", "a"]);
    expect(topBlockers(null)).toEqual([]);
  });
});

describe("agent digest", () => {
  const output = {
    url: "https://example.app/",
    domain: "example.app",
    title: "Example App",
    description: "Agent-ready pricing",
    summaryExcerpt: "Example App helps teams ship.",
    headings: [
      { level: 1, text: "  Ship   faster " },
      { level: 2, text: "Pricing" },
      { level: 4, text: "Too deep" },
      { level: 3, text: "" },
    ],
    keyLinks: [{ label: "Docs", href: "https://example.app/docs" }],
    schemaTypes: ["Organization", "Product"],
  } as unknown as MachineOutputJson;

  it("keeps an H1-H3 outline with collapsed whitespace", () => {
    expect(digestOutline(output.headings)).toEqual([
      { level: 1, text: "Ship faster" },
      { level: 2, text: "Pricing" },
    ]);
  });

  it("renders copyable markdown", () => {
    const markdown = digestToMarkdown(output);
    expect(markdown).toContain("# Example App");
    expect(markdown).toContain("- H1 Ship faster");
    expect(markdown).toContain("  - H2 Pricing");
    expect(markdown).toContain("- [Docs](https://example.app/docs)");
    expect(markdown).toContain("Organization, Product");
  });
});
