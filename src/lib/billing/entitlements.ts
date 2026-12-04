import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { scans, users } from "@/db/schema";
import { computeFixPackManifest } from "@/lib/scanner/fix-pack";
import type { ReportAccessState, ScanCheck, ScanResult } from "@/types/scan";

export interface EntitlementSubject {
  plan: "free" | "pro";
  auditPassCredits?: number | null;
}

export interface ScanEntitlementTarget {
  deepUnlocked?: boolean | null;
}

/**
 * Pure check: whether the caller already has full deep report / Fix-Pack ZIP access.
 */
export function hasDeepReportAccess(
  user: EntitlementSubject | null | undefined,
  scan: ScanEntitlementTarget | null | undefined,
): boolean {
  if (user?.plan === "pro") return true;
  if (scan?.deepUnlocked) return true;
  return false;
}

const FREE_LLMS_PREVIEW_LINES = 5;

function pickTopImpactBlockerId(checks: ScanCheck[] | null): string | null {
  if (!checks || checks.length === 0) return null;
  const nonPassing = checks
    .filter((check) => check.status !== "pass" && check.fixHint.trim().length > 0)
    .sort((a, b) => {
      const lossDiff = (b.maxScore - b.score) - (a.maxScore - a.score);
      if (lossDiff !== 0) return lossDiff;
      if (a.status === "fail" && b.status !== "fail") return -1;
      if (b.status === "fail" && a.status !== "fail") return 1;
      return 0;
    });
  return nonPassing[0]?.id ?? null;
}

function buildLlmsPreview(raw: string | null): {
  previewText: string | null;
  previewLineCount: number;
  totalLines: number;
  totalBytes: number;
} {
  if (!raw) {
    return { previewText: null, previewLineCount: 0, totalLines: 0, totalBytes: 0 };
  }
  const allLines = raw.split(/\r?\n/);
  const totalBytes = Buffer.byteLength(raw, "utf8");
  const kept: string[] = [];
  let nonEmptyCount = 0;

  for (const line of allLines) {
    kept.push(line);
    if (line.trim().length > 0) {
      nonEmptyCount += 1;
      if (nonEmptyCount >= FREE_LLMS_PREVIEW_LINES) break;
    }
  }

  return {
    previewText: kept.join("\n"),
    previewLineCount: kept.length,
    totalLines: allLines.length,
    totalBytes,
  };
}

/**
 * Enforces Parsory's server-side "Trust-Then-Lock" commercial value gate.
 * - Unlocked (Pro or Deep Audit Pass credit spent): returns 100% of fix playbooks,
 *   full generated `llms.txt`, and Fix-Pack manifest.
 * - Locked (Free): keeps all scores, telemetry, crawler policies, DOM map, entities,
 *   all check findings (`summary`), and EXACTLY ONE top-blocker `fixHint` (competence
 *   proof), while redacting remaining `fixHint`s and truncating `generatedLlmsTxt`
 *   to a 5-line teaser so paid transformation artifacts are never leaked via API/SSR.
 */
export function redactScanResultForViewer(
  scan: ScanResult,
  unlocked: boolean,
): ScanResult {
  const kitManifest = computeFixPackManifest(scan);
  const fullLlms = scan.generatedLlmsTxt ?? "";
  const fullLlmsLines = fullLlms ? fullLlms.split(/\r?\n/).length : 0;
  const fullLlmsBytes = fullLlms ? Buffer.byteLength(fullLlms, "utf8") : 0;

  if (unlocked) {
    const reportAccess: ReportAccessState = {
      unlocked: true,
      freePreviewFixId: null,
      lockedFixCount: 0,
      llmsPreviewLineCount: fullLlmsLines,
      llmsTotalLines: fullLlmsLines,
      llmsTotalBytes: fullLlmsBytes,
      kitManifest,
    };
    return {
      ...scan,
      deepUnlocked: true,
      checks: scan.checks ? scan.checks.map((c) => ({ ...c, fixLocked: false })) : null,
      reportAccess,
    };
  }

  const freePreviewFixId = pickTopImpactBlockerId(scan.checks);
  let lockedFixCount = 0;

  const redactedChecks: ScanCheck[] | null = scan.checks
    ? scan.checks.map((check) => {
        if (check.status === "pass" || check.id === freePreviewFixId) {
          return { ...check, fixLocked: false };
        }
        lockedFixCount += 1;
        return {
          ...check,
          fixHint: "",
          fixLocked: true,
        };
      })
    : null;

  const llmsTeaser = buildLlmsPreview(scan.generatedLlmsTxt);

  const reportAccess: ReportAccessState = {
    unlocked: false,
    freePreviewFixId,
    lockedFixCount,
    llmsPreviewLineCount: llmsTeaser.previewLineCount,
    llmsTotalLines: llmsTeaser.totalLines,
    llmsTotalBytes: llmsTeaser.totalBytes,
    kitManifest,
  };

  return {
    ...scan,
    deepUnlocked: false,
    checks: redactedChecks,
    generatedLlmsTxt: llmsTeaser.previewText,
    reportAccess,
  };
}

export type UnlockScanResult =
  | { unlocked: true; via: "pro" | "already_unlocked" | "credit"; remainingCredits: number }
  | { unlocked: false; reason: "NO_CREDITS" | "SCAN_NOT_FOUND" };

/**
 * Atomically unlocks a scan for Fix-Pack ZIP & deep remediation access.
 * - Pro Continuous users unlock without spending credits.
 * - Already-unlocked scans succeed idempotently.
 * - Deep Audit Pass holders atomically consume exactly 1 credit (`audit_pass_credits > 0`).
 */
export async function unlockScanWithEntitlement(params: {
  userId: string;
  scanId: string;
}): Promise<UnlockScanResult> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [userRow] = await tx
      .select({
        id: users.id,
        plan: users.plan,
        auditPassCredits: users.auditPassCredits,
      })
      .from(users)
      .where(eq(users.id, params.userId))
      .limit(1);

    if (!userRow) {
      return { unlocked: false, reason: "NO_CREDITS" };
    }

    const [scanRow] = await tx
      .select({
        id: scans.id,
        deepUnlocked: scans.deepUnlocked,
      })
      .from(scans)
      .where(eq(scans.id, params.scanId))
      .limit(1);

    if (!scanRow) {
      return { unlocked: false, reason: "SCAN_NOT_FOUND" };
    }

    if (userRow.plan === "pro") {
      if (!scanRow.deepUnlocked) {
        await tx
          .update(scans)
          .set({ deepUnlocked: true })
          .where(eq(scans.id, params.scanId));
      }
      return {
        unlocked: true,
        via: "pro",
        remainingCredits: userRow.auditPassCredits,
      };
    }

    if (scanRow.deepUnlocked) {
      return {
        unlocked: true,
        via: "already_unlocked",
        remainingCredits: userRow.auditPassCredits,
      };
    }

    // Atomic conditional decrement prevents race-condition double spend
    const decremented = await tx
      .update(users)
      .set({
        auditPassCredits: sql`${users.auditPassCredits} - 1`,
      })
      .where(and(eq(users.id, params.userId), gt(users.auditPassCredits, 0)))
      .returning({ remainingCredits: users.auditPassCredits });

    const updatedUser = decremented[0];
    if (!updatedUser) {
      return { unlocked: false, reason: "NO_CREDITS" };
    }

    await tx
      .update(scans)
      .set({ deepUnlocked: true })
      .where(eq(scans.id, params.scanId));

    return {
      unlocked: true,
      via: "credit",
      remainingCredits: updatedUser.remainingCredits,
    };
  });
}
