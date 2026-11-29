import { and, desc, eq } from "drizzle-orm";
import { AgentReadinessIndex } from "@/components/funnel/AgentReadinessIndex";
import { AgentVisionCompare } from "@/components/funnel/AgentVisionCompare";
import { FinalCtaBand } from "@/components/funnel/FinalCtaBand";
import { ValueBento } from "@/components/funnel/ValueBento";
import { HeroScanner } from "@/components/scanner/HeroScanner";
import { SensoryLayersStorySection } from "@/components/scanner/SensoryLayersStorySection";
import { getDb } from "@/db";
import { scans } from "@/db/schema";

export const dynamic = "force-dynamic";

async function getRecentPublicScans() {
  if (!process.env.DATABASE_URL) return [];
  try {
    const db = getDb();
    return await db
      .select({
        id: scans.id,
        normalizedDomain: scans.normalizedDomain,
        agentReadabilityScore: scans.agentReadabilityScore,
        metadataIntegrityScore: scans.metadataIntegrityScore,
        nodeCount: scans.nodeCount,
        completedAt: scans.completedAt,
      })
      .from(scans)
      .where(and(eq(scans.isPublic, true), eq(scans.status, "completed")))
      .orderBy(desc(scans.completedAt))
      .limit(6);
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const recentScans = await getRecentPublicScans();

  return (
    <div className="flex flex-col">
      {/* Above-the-Fold Hero Command Scanner (100% anonymous, zero login friction) */}
      <HeroScanner />

      {/* Phase 2 slot: pinned R3F 5-layer scroll-story (static stage on mobile) */}
      <SensoryLayersStorySection />

      {/* Conversion funnel */}
      <AgentVisionCompare />

      {/* Live DB-backed public index (Programmatic SEO showcase) */}
      {recentScans.length > 0 && <AgentReadinessIndex scans={recentScans} />}

      <ValueBento />
      <FinalCtaBand />
    </div>
  );
}
