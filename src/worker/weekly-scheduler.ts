import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { projects, scans, users } from "@/db/schema";
import { enqueueScanJob } from "@/lib/queue";
import { getRedis } from "@/lib/redis";
import { assertSafeUrl, SsrfBlockedError } from "@/lib/security/ssrf-guard";
import { normalizeTargetUrl } from "@/lib/utils/url";
import type { ScanStatus } from "@/types/scan";

export const WEEKLY_RESCAN_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
export const WEEKLY_SWEEP_INTERVAL_MS = 15 * 60 * 1000;
export const WEEKLY_SCHEDULER_LOCK_KEY = "parsory:scheduler:weekly-lock";
export const WEEKLY_SCHEDULER_LOCK_TTL_SECONDS = 600;
export const MAX_PROJECTS_PER_SWEEP = 20;

const IN_FLIGHT_STATUSES = new Set<ScanStatus>([
  "queued",
  "parse",
  "perceive",
  "analyze",
  "signalize",
]);

export interface WeeklyScanCandidate {
  scanFrequency: "manual" | "weekly";
  ownerPlan: "free" | "pro";
  latestScan: {
    status: ScanStatus;
    createdAt: Date;
    isPublic: boolean;
  } | null;
  now?: Date;
}

/**
 * Pure eligibility predicate for automated weekly Pro drift rescans.
 * - Requires active Pro entitlement and `scanFrequency === "weekly"`.
 * - Never overlaps an in-flight scan for the same project.
 * - Enforces a minimum 7-day interval since the latest scan's creation time.
 */
export function isProjectDueForWeeklyScan(candidate: WeeklyScanCandidate): boolean {
  if (candidate.scanFrequency !== "weekly") return false;
  if (candidate.ownerPlan !== "pro") return false;

  const latest = candidate.latestScan;
  if (!latest) return true;

  if (IN_FLIGHT_STATUSES.has(latest.status)) return false;

  const nowMs = (candidate.now ?? new Date()).getTime();
  return nowMs - latest.createdAt.getTime() >= WEEKLY_RESCAN_INTERVAL_MS;
}

export interface WeeklySweepSummary {
  acquiredLock: boolean;
  checked: number;
  enqueued: number;
  skipped: number;
  blocked: number;
}

/**
 * Distributed-locked sweep that enqueues due weekly rescans for active Pro
 * monitored domains. Re-enforces SSRF validation on every scheduled target and
 * preserves each project's prior scan visibility (`isPublic`).
 */
export async function runWeeklyRescanSweep(
  workerId: string,
  now: Date = new Date(),
): Promise<WeeklySweepSummary> {
  const summary: WeeklySweepSummary = {
    acquiredLock: false,
    checked: 0,
    enqueued: 0,
    skipped: 0,
    blocked: 0,
  };

  const lockResult = await getRedis().set(
    WEEKLY_SCHEDULER_LOCK_KEY,
    workerId,
    "EX",
    WEEKLY_SCHEDULER_LOCK_TTL_SECONDS,
    "NX",
  );
  if (lockResult !== "OK") {
    return summary;
  }
  summary.acquiredLock = true;

  const db = getDb();
  const candidates = await db
    .select({
      projectId: projects.id,
      userId: projects.userId,
      domain: projects.domain,
      rootUrl: projects.rootUrl,
      scanFrequency: projects.scanFrequency,
      ownerPlan: users.plan,
    })
    .from(projects)
    .innerJoin(users, eq(projects.userId, users.id))
    .where(and(eq(projects.scanFrequency, "weekly"), eq(users.plan, "pro")));

  for (const project of candidates) {
    if (summary.enqueued >= MAX_PROJECTS_PER_SWEEP) break;
    summary.checked += 1;

    const latestRows = await db
      .select({
        status: scans.status,
        createdAt: scans.createdAt,
        isPublic: scans.isPublic,
      })
      .from(scans)
      .where(
        and(
          eq(scans.userId, project.userId),
          eq(scans.normalizedDomain, project.domain),
        ),
      )
      .orderBy(desc(scans.createdAt))
      .limit(1);

    const latestScan = latestRows[0] ?? null;

    if (
      !isProjectDueForWeeklyScan({
        scanFrequency: project.scanFrequency,
        ownerPlan: project.ownerPlan,
        latestScan,
        now,
      })
    ) {
      summary.skipped += 1;
      continue;
    }

    let safeUrl: string;
    let normalizedDomain: string;
    try {
      const normalized = normalizeTargetUrl(project.rootUrl);
      await assertSafeUrl(normalized.targetUrl);
      safeUrl = normalized.targetUrl;
      normalizedDomain = normalized.normalizedDomain;
    } catch (err) {
      summary.blocked += 1;
      const reason =
        err instanceof SsrfBlockedError || err instanceof Error
          ? err.message
          : "URL validation failed";
      console.warn(
        `[scheduler] Skipping weekly rescan for ${project.domain} (${project.projectId}): ${reason}`,
      );
      continue;
    }

    // Preserve previous privacy mode so private domains are never flipped public.
    const isPublic = latestScan ? latestScan.isPublic : true;

    const [created] = await db
      .insert(scans)
      .values({
        userId: project.userId,
        targetUrl: safeUrl,
        normalizedDomain,
        status: "queued",
        filterMode: "full",
        isPublic,
        deepUnlocked: true,
      })
      .returning({ id: scans.id });

    if (!created) continue;

    await enqueueScanJob({
      scanId: created.id,
      targetUrl: safeUrl,
      normalizedDomain,
      filterMode: "full",
    });

    summary.enqueued += 1;
    console.log(
      `[scheduler] Enqueued weekly drift scan ${created.id} for ${normalizedDomain}`,
    );
  }

  return summary;
}
