import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { projects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const patchProjectSchema = z.object({
  scanFrequency: z.enum(["manual", "weekly"]).optional(),
  alertEmailEnabled: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = patchProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload." },
        { status: 400 },
      );
    }

    if (parsed.data.scanFrequency === "weekly" && user.plan !== "pro") {
      return NextResponse.json(
        {
          error:
            "Automated weekly monitoring requires Pro Continuous (18.95 €/month).",
          code: "PAYMENT_REQUIRED",
        },
        { status: 402 },
      );
    }

    const db = getDb();
    const updated = await db
      .update(projects)
      .set({
        ...(parsed.data.scanFrequency !== undefined
          ? { scanFrequency: parsed.data.scanFrequency }
          : {}),
        ...(parsed.data.alertEmailEnabled !== undefined
          ? { alertEmailEnabled: parsed.data.alertEmailEnabled }
          : {}),
      })
      .where(and(eq(projects.id, id), eq(projects.userId, user.id)))
      .returning();

    const row = updated[0];
    if (!row) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    return NextResponse.json({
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
    });
  } catch (err) {
    console.error("[api/projects/[id] PATCH] Error:", err);
    return NextResponse.json(
      { error: "Unable to update project." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
    }

    const db = getDb();
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.userId, user.id)))
      .returning({ id: projects.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/projects/[id] DELETE] Error:", err);
    return NextResponse.json(
      { error: "Unable to delete project." },
      { status: 500 },
    );
  }
}
