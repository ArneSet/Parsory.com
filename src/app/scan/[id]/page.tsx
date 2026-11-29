import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ScanResultsView } from "@/components/results/ScanResultsView";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ScanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const db = getDb();
  const rows = await db.select().from(scans).where(eq(scans.id, id)).limit(1);
  const row = rows[0];
  if (!row) {
    notFound();
  }

  return <ScanResultsView initialScan={mapScanRowToResult(row)} />;
}
