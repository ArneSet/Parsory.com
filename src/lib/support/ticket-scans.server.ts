import { and, desc, eq, isNull, or, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import {
  SUPPORT_SCAN_OPTION_LIMIT,
  isScanUuid,
  type SupportScanOption,
  type SupportScanStatus,
} from "@/lib/support/ticket-scans";

interface ScanOwner {
  userId?: string | null;
  anonToken?: string | null;
}

function ownerFilter({ userId, anonToken }: ScanOwner): SQL | null {
  const clauses: SQL[] = [];
  if (userId) clauses.push(eq(scans.userId, userId));
  // Anonymous scans count only while they are still unclaimed by any account.
  if (anonToken) {
    clauses.push(and(eq(scans.anonToken, anonToken), isNull(scans.userId))!);
  }
  if (clauses.length === 0) return null;
  return clauses.length === 1 ? clauses[0]! : or(...clauses)!;
}

/** The visitor's own latest scans for the support ticket pickers. */
export async function loadSupportScanOptions(
  owner: ScanOwner,
): Promise<SupportScanOption[]> {
  const where = ownerFilter(owner);
  if (!where) return [];

  const rows = await getDb()
    .select({
      id: scans.id,
      domain: scans.normalizedDomain,
      targetUrl: scans.targetUrl,
      status: scans.status,
      score: scans.agentReadabilityScore,
      createdAt: scans.createdAt,
    })
    .from(scans)
    .where(where)
    .orderBy(desc(scans.createdAt))
    .limit(SUPPORT_SCAN_OPTION_LIMIT);

  return rows.map((row) => ({
    id: row.id,
    domain: row.domain,
    targetUrl: row.targetUrl,
    status: row.status as SupportScanStatus,
    score: row.score ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

/**
 * Resolves a submitted scan ID only if it belongs to the submitter. Foreign or
 * malformed IDs resolve to null, so a ticket never references someone else's scan.
 */
export async function resolveOwnedSupportScan(
  scanId: string | null | undefined,
  owner: ScanOwner,
): Promise<{ id: string; domain: string } | null> {
  if (!isScanUuid(scanId)) return null;
  const ownership = ownerFilter(owner);
  if (!ownership) return null;

  const [row] = await getDb()
    .select({ id: scans.id, domain: scans.normalizedDomain })
    .from(scans)
    .where(and(eq(scans.id, scanId.trim()), ownership))
    .limit(1);

  return row ?? null;
}
