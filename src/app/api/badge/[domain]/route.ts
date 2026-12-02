import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { renderParsoryBadgeSvg } from "@/lib/scanner/badge";
import { normalizeDomain } from "@/lib/utils/url";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ domain: string }> },
) {
  const { domain: rawDomain } = await context.params;
  let decodedDomain = rawDomain;
  try {
    decodedDomain = decodeURIComponent(rawDomain);
  } catch {
    decodedDomain = "";
  }
  const domain = normalizeDomain(decodedDomain);

  let score: number | null = null;
  if (domain) {
    try {
      const db = getDb();
      const rows = await db
        .select({ score: scans.agentReadabilityScore })
        .from(scans)
        .where(
          and(
            eq(scans.normalizedDomain, domain),
            eq(scans.status, "completed"),
            eq(scans.isPublic, true),
          ),
        )
        .orderBy(desc(scans.completedAt))
        .limit(1);

      score = rows[0]?.score ?? null;
    } catch {
      score = null;
    }
  }

  const svg = renderParsoryBadgeSvg({
    domain: domain || "website",
    score,
  });

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
