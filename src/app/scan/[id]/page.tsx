import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ScanResultsView } from "@/components/results/ScanResultsView";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import {
  hasDeepReportAccess,
  redactScanResultForViewer,
} from "@/lib/billing/entitlements";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One query per request, shared by generateMetadata and the page. */
const findScan = cache(async (id: string) => {
  const db = getDb();
  const rows = await db.select().from(scans).where(eq(scans.id, id)).limit(1);
  return rows[0] ?? null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) return { title: "Scan Not Found" };

  try {
    const row = await findScan(id);
    if (!row) return { title: "Scan Not Found" };

    const domain = row.normalizedDomain;
    // Private reports are reachable by link only; keep them out of indexes.
    const robots = row.isPublic ? undefined : { index: false, follow: false };
    if (row.status === "completed" && row.agentReadabilityScore != null) {
      return {
        title: `${domain} — ${row.agentReadabilityScore}/100 Agent Readability`,
        description: `Parsory agent-readability report for ${row.targetUrl}: SSR retention, AI crawler policy, Schema.org entities, DOM structure map and a generated llms.txt.`,
        robots,
      };
    }
    if (row.status === "failed") return { title: `Scan failed · ${domain}`, robots };
    return { title: `Scanning ${domain}`, robots };
  } catch {
    return { title: "Scan Report" };
  }
}

export default async function ScanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const [row, user] = await Promise.all([findScan(id), getCurrentUser()]);
  if (!row) {
    notFound();
  }

  const unlocked = hasDeepReportAccess(user, row);
  const scan = redactScanResultForViewer(mapScanRowToResult(row), unlocked);

  // Keyed by scan id: a rescan navigates here with a new id and must never
  // inherit the previous scan's client state.
  return <ScanResultsView key={row.id} initialScan={scan} publicOrigin={getPublicAppOrigin()} />;
}
