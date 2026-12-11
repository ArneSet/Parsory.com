import { describe, expect, it } from "vitest";
import {
  buildSupportDomainOptions,
  describeSupportScanStatus,
  filterSupportScans,
  formatSupportScanStamp,
  isScanUuid,
  type SupportScanOption,
} from "../ticket-scans";

function scan(partial: Partial<SupportScanOption> & { id: string }): SupportScanOption {
  return {
    domain: "socialnoob.com",
    targetUrl: "https://socialnoob.com",
    status: "completed",
    score: 72,
    createdAt: "2026-12-10T10:00:00.000Z",
    ...partial,
  };
}

describe("support ticket scan pickers", () => {
  const scans = [
    scan({ id: "a", createdAt: "2026-12-09T08:00:00.000Z", score: 41 }),
    scan({ id: "b", domain: "parsory.com", createdAt: "2026-12-11T21:00:00.000Z", score: 96 }),
    scan({ id: "c", createdAt: "2026-12-11T09:30:00.000Z", score: 58 }),
    scan({ id: "d", domain: "example.org", status: "failed", score: null, createdAt: "2026-12-01T12:00:00.000Z" }),
  ];

  it("groups scans into one option per domain, newest activity first", () => {
    const options = buildSupportDomainOptions(scans);
    expect(options.map((o) => o.domain)).toEqual(["parsory.com", "socialnoob.com", "example.org"]);
    const socialnoob = options.find((o) => o.domain === "socialnoob.com")!;
    expect(socialnoob.scanCount).toBe(2);
    expect(socialnoob.latest.id).toBe("c");
  });

  it("filters scans by domain and sorts newest first", () => {
    expect(filterSupportScans(scans, "socialnoob.com").map((s) => s.id)).toEqual(["c", "a"]);
    expect(filterSupportScans(scans, null).map((s) => s.id)).toEqual(["b", "c", "a", "d"]);
  });

  it("formats stamps in Europe/Berlin and describes status", () => {
    expect(formatSupportScanStamp("2026-12-11T21:58:00.000Z")).toBe("11 Dec 2026, 22:58");
    expect(formatSupportScanStamp("not-a-date")).toBe("");
    expect(describeSupportScanStatus(scans[1]!)).toBe("96/100");
    expect(describeSupportScanStatus(scans[3]!)).toBe("Failed");
    expect(describeSupportScanStatus(scan({ id: "q", status: "queued", score: null }))).toBe("Queued");
  });

  it("accepts only UUID scan IDs", () => {
    expect(isScanUuid("4f93c95d-2d73-4a7e-9a51-0c1d2e3f4a5b")).toBe(true);
    expect(isScanUuid("4f93c95d")).toBe(false);
    expect(isScanUuid("'; drop table scans; --")).toBe(false);
    expect(isScanUuid(undefined)).toBe(false);
  });
});
