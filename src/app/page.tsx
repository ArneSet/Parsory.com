import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { AgentReadinessIndex } from "@/components/funnel/AgentReadinessIndex";
import { AgentVisionCompare } from "@/components/funnel/AgentVisionCompare";
import { FinalCtaBand } from "@/components/funnel/FinalCtaBand";
import { toPublicIndexEntry, type PublicIndexEntry } from "@/components/funnel/public-index";
import { ValueBento } from "@/components/funnel/ValueBento";
import { HeroScanner } from "@/components/scanner/HeroScanner";
import { SensoryLayersStorySection } from "@/components/scanner/SensoryLayersStorySection";
import { getDb } from "@/db";
import { scans } from "@/db/schema";

export const dynamic = "force-dynamic";

const PUBLIC_INDEX_SIZE = 8;

/**
 * Latest completed public report per domain (DISTINCT ON), newest domains
 * first. Repeated rescans of one domain can no longer crowd every other
 * domain out of the index.
 */
async function getPublicIndex(): Promise<PublicIndexEntry[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const db = getDb();
    const latestPerDomain = db
      .selectDistinctOn([scans.normalizedDomain], {
        id: scans.id,
        normalizedDomain: scans.normalizedDomain,
        agentReadabilityScore: scans.agentReadabilityScore,
        metadataIntegrityScore: scans.metadataIntegrityScore,
        nodeCount: scans.nodeCount,
        completedAt: scans.completedAt,
        telemetry: sql<unknown>`${scans.machineOutputJson} -> 'telemetry'`.as("telemetry"),
        crawlerPolicy: sql<unknown>`${scans.machineOutputJson} -> 'aiCrawlerPolicy'`.as("crawler_policy"),
      })
      .from(scans)
      .where(
        and(
          eq(scans.isPublic, true),
          eq(scans.status, "completed"),
          isNotNull(scans.completedAt),
        ),
      )
      .orderBy(scans.normalizedDomain, desc(scans.completedAt))
      .as("latest_per_domain");

    const rows = await db
      .select()
      .from(latestPerDomain)
      .orderBy(desc(latestPerDomain.completedAt))
      .limit(PUBLIC_INDEX_SIZE);

    return rows.map(toPublicIndexEntry);
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const publicIndex = await getPublicIndex();

  return (
    <div className="flex flex-col">
      {/* Above-the-fold hero command scanner (anonymous, zero login friction) */}
      <HeroScanner />

      {/* Phase 2 slot: pinned R3F 5-layer cinema story (static stage on mobile) */}
      <SensoryLayersStorySection />

      {/* Funnel */}
      <AgentVisionCompare />
      <AgentReadinessIndex entries={publicIndex} />
      <ValueBento />
      <FinalCtaBand />
    </div>
  );
}
