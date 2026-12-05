import { describe, expect, it } from "vitest";
import {
  isProjectDueForWeeklyScan,
  WEEKLY_RESCAN_INTERVAL_MS,
} from "../weekly-scheduler";

describe("isProjectDueForWeeklyScan", () => {
  const now = new Date("2026-12-12T12:00:00.000Z");

  it("rejects manual projects and non-Pro accounts", () => {
    expect(
      isProjectDueForWeeklyScan({
        scanFrequency: "manual",
        ownerPlan: "pro",
        latestScan: null,
        now,
      }),
    ).toBe(false);

    expect(
      isProjectDueForWeeklyScan({
        scanFrequency: "weekly",
        ownerPlan: "free",
        latestScan: null,
        now,
      }),
    ).toBe(false);
  });

  it("enqueues Pro weekly projects with no previous scan", () => {
    expect(
      isProjectDueForWeeklyScan({
        scanFrequency: "weekly",
        ownerPlan: "pro",
        latestScan: null,
        now,
      }),
    ).toBe(true);
  });

  it("skips projects with an in-flight scan regardless of age", () => {
    const oldDate = new Date(now.getTime() - WEEKLY_RESCAN_INTERVAL_MS * 2);
    for (const status of [
      "queued",
      "parse",
      "perceive",
      "analyze",
      "signalize",
    ] as const) {
      expect(
        isProjectDueForWeeklyScan({
          scanFrequency: "weekly",
          ownerPlan: "pro",
          latestScan: { status, createdAt: oldDate, isPublic: true },
          now,
        }),
      ).toBe(false);
    }
  });

  it("skips projects scanned less than 7 days ago", () => {
    const sixDaysAgo = new Date(now.getTime() - WEEKLY_RESCAN_INTERVAL_MS + 60_000);
    expect(
      isProjectDueForWeeklyScan({
        scanFrequency: "weekly",
        ownerPlan: "pro",
        latestScan: { status: "completed", createdAt: sixDaysAgo, isPublic: true },
        now,
      }),
    ).toBe(false);
  });

  it("enqueues projects whose latest completed or failed scan is >= 7 days old", () => {
    const exactlySevenDaysAgo = new Date(now.getTime() - WEEKLY_RESCAN_INTERVAL_MS);
    expect(
      isProjectDueForWeeklyScan({
        scanFrequency: "weekly",
        ownerPlan: "pro",
        latestScan: { status: "completed", createdAt: exactlySevenDaysAgo, isPublic: true },
        now,
      }),
    ).toBe(true);

    expect(
      isProjectDueForWeeklyScan({
        scanFrequency: "weekly",
        ownerPlan: "pro",
        latestScan: { status: "failed", createdAt: exactlySevenDaysAgo, isPublic: false },
        now,
      }),
    ).toBe(true);
  });
});
