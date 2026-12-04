import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { projects, scans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import {
  FREE_MAX_MONITORED_DOMAINS,
  PRO_MAX_MONITORED_DOMAINS,
} from "@/lib/billing/plans";
import { assertSafeUrl, SsrfBlockedError } from "@/lib/security/ssrf-guard";
import { normalizeTargetUrl } from "@/lib/utils/url";

const createProjectSchema = z.object({
  url: z.string().trim().min(3).max(2048),
  scanFrequency: z.enum(["manual", "weekly"]).optional().default("weekly"),
  alertEmailEnabled: z.boolean().optional().default(true),
  lastScanId: z.string().uuid().optional().nullable(),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, user.id))
      .orderBy(desc(projects.createdAt));

    return NextResponse.json({
      projects: rows.map((p) => ({
        id: p.id,
        domain: p.domain,
        rootUrl: p.rootUrl,
        scanFrequency: p.scanFrequency,
        lastScanId: p.lastScanId,
        lastScore: p.lastScore,
        alertEmailEnabled: p.alertEmailEnabled,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[api/projects GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load projects." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid project data." },
        { status: 400 },
      );
    }

    let normalized: ReturnType<typeof normalizeTargetUrl>;
    try {
      normalized = normalizeTargetUrl(parsed.data.url);
      await assertSafeUrl(normalized.targetUrl);
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        return NextResponse.json(
          { error: err.message, code: err.code },
          { status: 400 },
        );
      }
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid URL." },
        { status: 400 },
      );
    }

    const db = getDb();

    // Find latest completed scan for this domain that is public or owned by user
    let lastScanId = parsed.data.lastScanId ?? null;
    let lastScore: number | null = null;

    if (lastScanId) {
      const scanRows = await db
        .select({
          id: scans.id,
          score: scans.agentReadabilityScore,
        })
        .from(scans)
        .where(
          and(
            eq(scans.id, lastScanId),
            or(eq(scans.isPublic, true), eq(scans.userId, user.id)),
          ),
        )
        .limit(1);
      if (scanRows[0]) {
        lastScore = scanRows[0].score ?? null;
      } else {
        lastScanId = null;
      }
    } else {
      const scanRows = await db
        .select({
          id: scans.id,
          score: scans.agentReadabilityScore,
        })
        .from(scans)
        .where(
          and(
            eq(scans.normalizedDomain, normalized.normalizedDomain),
            eq(scans.status, "completed"),
            or(eq(scans.isPublic, true), eq(scans.userId, user.id)),
          ),
        )
        .orderBy(desc(scans.completedAt))
        .limit(1);
      if (scanRows[0]) {
        lastScanId = scanRows[0].id;
        lastScore = scanRows[0].score;
      }
    }

    const existing = await db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.userId, user.id),
          eq(projects.domain, normalized.normalizedDomain),
        ),
      )
      .limit(1);

    const effectiveFrequency =
      user.plan === "pro" ? parsed.data.scanFrequency : "manual";

    let row = existing[0];
    if (row) {
      const updated = await db
        .update(projects)
        .set({
          rootUrl: normalized.targetUrl,
          scanFrequency: effectiveFrequency,
          alertEmailEnabled:
            user.plan === "pro" ? parsed.data.alertEmailEnabled : false,
          lastScanId: lastScanId ?? row.lastScanId,
          lastScore: lastScore ?? row.lastScore,
        })
        .where(eq(projects.id, row.id))
        .returning();
      row = updated[0]!;
    } else {
      const userProjects = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.userId, user.id));

      const maxDomains =
        user.plan === "pro"
          ? PRO_MAX_MONITORED_DOMAINS
          : FREE_MAX_MONITORED_DOMAINS;

      if (userProjects.length >= maxDomains) {
        return NextResponse.json(
          {
            error:
              user.plan === "pro"
                ? `Pro Continuous includes up to ${PRO_MAX_MONITORED_DOMAINS} monitored domains. Remove an existing domain or contact service@parsory.com for Agency capacity.`
                : `Free accounts can track ${FREE_MAX_MONITORED_DOMAINS} domain. Upgrade to Pro Continuous (18.95 €/month) to continuously monitor up to ${PRO_MAX_MONITORED_DOMAINS} domains.`,
            code: user.plan === "pro" ? "PLAN_LIMIT_REACHED" : "PAYMENT_REQUIRED",
          },
          { status: 402 },
        );
      }

      const inserted = await db
        .insert(projects)
        .values({
          userId: user.id,
          domain: normalized.normalizedDomain,
          rootUrl: normalized.targetUrl,
          scanFrequency: effectiveFrequency,
          alertEmailEnabled:
            user.plan === "pro" ? parsed.data.alertEmailEnabled : false,
          lastScanId,
          lastScore,
        })
        .returning();
      row = inserted[0]!;
    }

    return NextResponse.json(
      {
        project: {
          id: row.id,
          domain: row.domain,
          rootUrl: row.rootUrl,
          scanFrequency: row.scanFrequency,
          lastScanId: row.lastScanId,
          lastScore: row.lastScore,
          alertEmailEnabled: row.alertEmailEnabled,
          createdAt: row.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/projects POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to save monitored project." },
      { status: 500 },
    );
  }
}
