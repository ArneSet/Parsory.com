import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { scans, users } from "@/db/schema";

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
