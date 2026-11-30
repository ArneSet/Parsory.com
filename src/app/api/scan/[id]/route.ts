import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { getAnonToken, getCurrentUser } from "@/lib/auth/session";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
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

    if (!row.isPublic) {
      const [user, anonToken] = await Promise.all([
        getCurrentUser(),
        getAnonToken(),
      ]);
      const isOwner =
        (user && row.userId === user.id) ||
        (anonToken && row.anonToken === anonToken);
      if (!isOwner) {
        return NextResponse.json({ error: "Scan not found." }, { status: 404 });
      }
    }

    return NextResponse.json({ scan: mapScanRowToResult(row) });
  } catch (err) {
    console.error("[api/scan/[id] GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load scan details." },
      { status: 500 },
    );
  }
}
