import type { MetadataRoute } from "next";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getPublicAppOrigin();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${origin}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${origin}/pricing`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${origin}/roadmap`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${origin}/api-docs`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${origin}/support`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${origin}/status`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${origin}/impressum`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/datenschutz`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/agb`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/widerruf`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/kuendigen`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  if (!process.env.DATABASE_URL) {
    return staticRoutes;
  }

  try {
    const db = getDb();
    const domainRows = await db
      .selectDistinctOn([scans.normalizedDomain], {
        normalizedDomain: scans.normalizedDomain,
        completedAt: scans.completedAt,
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
      .limit(100);

    const dynamicRoutes: MetadataRoute.Sitemap = domainRows.map((row) => ({
      url: `${origin}/domain/${encodeURIComponent(row.normalizedDomain)}`,
      lastModified: row.completedAt ?? now,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...staticRoutes, ...dynamicRoutes];
  } catch {
    return staticRoutes;
  }
}
