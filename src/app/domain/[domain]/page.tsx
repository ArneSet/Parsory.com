import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { ScanResultsView } from "@/components/results/ScanResultsView";
import { UnscannedDomainTrigger } from "@/components/results/UnscannedDomainTrigger";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import {
  hasDeepReportAccess,
  redactScanResultForViewer,
} from "@/lib/billing/entitlements";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";
import { isValidDomainSlug, normalizeDomain } from "@/lib/utils/url";

export const dynamic = "force-dynamic";

async function findLatestDomainScan(domain: string) {
  const db = getDb();
  const rows = await db
    .select()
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
  return rows[0] ?? null;
}

function safeDecodeDomain(raw: string): string {
  try {
    return normalizeDomain(decodeURIComponent(raw));
  } catch {
    return "";
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>;
}): Promise<Metadata> {
  const { domain: raw } = await params;
  const domain = safeDecodeDomain(raw);
  if (!isValidDomainSlug(domain)) {
    return { title: "Domain Not Found" };
  }

  let scoreText = "";
  try {
    const latest = await findLatestDomainScan(domain);
    if (latest?.agentReadabilityScore != null) {
      scoreText = ` — ${latest.agentReadabilityScore}/100 Agent Readability`;
    }
  } catch {
    // ignore metadata DB error
  }

  return {
    title: `${domain}${scoreText}`,
    description: `Parsory AI-agent readability report for ${domain}: robots.txt AI policies, SSR retention, Schema.org JSON-LD, DOM structure map, and generated llms.txt.`,
    alternates: {
      canonical: `/domain/${encodeURIComponent(domain)}`,
    },
  };
}

export default async function DomainReportRoute({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: raw } = await params;
  const domain = safeDecodeDomain(raw);

  if (!isValidDomainSlug(domain)) {
    notFound();
  }

  const [latest, user] = await Promise.all([
    findLatestDomainScan(domain),
    getCurrentUser(),
  ]);
  if (!latest) {
    return <UnscannedDomainTrigger domain={domain} />;
  }

  const unlocked = hasDeepReportAccess(user, latest);
  const scan = redactScanResultForViewer(mapScanRowToResult(latest), unlocked);

  return (
    <ScanResultsView key={latest.id} initialScan={scan} publicOrigin={getPublicAppOrigin()} />
  );
}
