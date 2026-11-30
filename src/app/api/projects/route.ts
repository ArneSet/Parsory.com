import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { projects, scans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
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
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid URL." },
        { status: 400 },
      );
    }

    const db = getDb();

    // Find latest completed scan for this domain to pre-populate score
    let lastScanId = parsed.data.lastScanId ?? null;
    let lastScore: number | null = null;

    if (lastScanId) {
      const scanRows = await db
        .select({
          id: scans.id,
          score: scans.agentReadabilityScore,
        })
        .from(scans)
        .where(eq(scans.id, lastScanId))
        .limit(1);
      lastScore = scanRows[0]?.score ?? null;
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

    let row = existing[0];
    if (row) {
      const updated = await db
        .update(projects)
        .set({
          rootUrl: normalized.targetUrl,
          scanFrequency: parsed.data.scanFrequency,
          alertEmailEnabled: parsed.data.alertEmailEnabled,
          lastScanId: lastScanId ?? row.lastScanId,
          lastScore: lastScore ?? row.lastScore,
        })
        .where(eq(projects.id, row.id))
        .returning();
      row = updated[0]!;
    } else {
      const inserted = await db
        .insert(projects)
        .values({
          userId: user.id,
          domain: normalized.normalizedDomain,
          rootUrl: normalized.targetUrl,
          scanFrequency: parsed.data.scanFrequency,
          alertEmailEnabled: parsed.data.alertEmailEnabled,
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
