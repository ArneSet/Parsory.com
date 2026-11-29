import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ArrowUpRight, CheckCircle2, FileCode2, ShieldCheck, Terminal } from "lucide-react";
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

      {/* Isolated Phase 2 Drop-In Slot for React Three Fiber 5-Layer Scroll Story */}
      <SensoryLayersStorySection />

      {/* Recent Public Domain Reports (Programmatic SEO Showcase) */}
      {recentScans.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#34D399]">
                Live Public Index
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#E6E9F5]">
                Recently Analyzed Domains
              </h2>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentScans.map((item) => (
              <Link
                key={item.id}
                href={`/domain/${encodeURIComponent(item.normalizedDomain)}`}
                className="group flex items-center justify-between rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-4 transition-colors hover:border-[#6A5CFF]/60 hover:bg-[#1A1A2E]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-mono text-sm font-semibold text-[#E6E9F5]">
                      {item.normalizedDomain}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#9BA3B3] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#A855F7]" />
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-[#9BA3B3]">
                    Metadata {item.metadataIntegrityScore ?? 0}/100 &bull;{" "}
                    {(item.nodeCount ?? 0).toLocaleString()} nodes
                  </p>
                </div>
                <span className="shrink-0 rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-2.5 py-1 font-mono text-sm font-bold text-[#34D399]">
                  {item.agentReadabilityScore ?? 0}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Deterministic Architecture Callout */}
      <section className="border-t border-[rgba(155,163,179,0.12)] bg-[#131320]/40">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-3">
          <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6">
            <ShieldCheck className="h-6 w-6 text-[#34D399]" />
            <h3 className="mt-3 font-display text-base font-semibold text-[#E6E9F5]">
              Zero Hallucination Scoring
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
              Every point in your 0–100 score comes from 10 transparent,
              reproducible checks across HTTP, Playwright DOM, robots.txt, and
              Schema.org.
            </p>
          </div>

          <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6">
            <FileCode2 className="h-6 w-6 text-[#A855F7]" />
            <h3 className="mt-3 font-display text-base font-semibold text-[#E6E9F5]">
              One-Click Fix-Pack ZIP
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
              Download tailored <code className="text-[#E6E9F5]">llms.txt</code>,{" "}
              <code className="text-[#E6E9F5]">schema-org.jsonld</code>,{" "}
              <code className="text-[#E6E9F5]">robots-ai-patch.txt</code>, and an
              AI-IDE repair prompt in seconds.
            </p>
          </div>

          <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6">
            <Terminal className="h-6 w-6 text-[#FF8A3D]" />
            <h3 className="mt-3 font-display text-base font-semibold text-[#E6E9F5]">
              CI/CD API &amp; Dynamic SVG Badges
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
              Trigger automated scans via{" "}
              <code className="text-[#E6E9F5]">POST /api/v1/scan</code> and embed
              a live Parsory Agent-Ready SVG badge directly on your site or repo.
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#34D399]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <Link href="/api-docs" className="hover:underline">
                Explore API Docs &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
