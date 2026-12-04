import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import {
  authenticateApiKey,
  getAnonToken,
  getCurrentUser,
} from "@/lib/auth/session";
import {
  hasDeepReportAccess,
  redactScanResultForViewer,
} from "@/lib/billing/entitlements";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid scan ID." }, { status: 400 });
    }

    const db = getDb();
    const rows = await db.select().from(scans).where(eq(scans.id, id)).limit(1);
    const row = rows[0];

    if (!row) {
      return NextResponse.json({ error: "Scan not found." }, { status: 404 });
    }

    const [user, anonToken, apiAuth] = await Promise.all([
      getCurrentUser(),
      getAnonToken(),
      authenticateApiKey(request),
    ]);
    const callerUser = user ?? apiAuth?.user ?? null;

    if (!row.isPublic) {
      const isOwner =
        (user && row.userId === user.id) ||
        (apiAuth && row.userId === apiAuth.user.id) ||
        (anonToken && row.anonToken === anonToken);
      if (!isOwner) {
        return NextResponse.json({ error: "Scan not found." }, { status: 404 });
      }
    }

    const unlocked = hasDeepReportAccess(callerUser, row);
    return NextResponse.json({
      scan: redactScanResultForViewer(mapScanRowToResult(row), unlocked),
    });
  } catch (err) {
    console.error("[api/scan/[id] GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load scan details." },
      { status: 500 },
    );
  }
}
