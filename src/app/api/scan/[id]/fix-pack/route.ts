import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { generateFixPackZip } from "@/lib/scanner/fix-pack";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: "Authentication required to download the Fix-Pack ZIP.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 },
      );
    }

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

    if (row.status !== "completed") {
      return NextResponse.json(
        { error: "Scan is not completed yet." },
        { status: 409 },
      );
    }

    const scanResult = mapScanRowToResult(row);
    const { filename, buffer } = await generateFixPackZip(scanResult);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "Content-Length": String(buffer.byteLength),
      },
    });
  } catch (err) {
    console.error("[api/scan/[id]/fix-pack GET] Error:", err);
    return NextResponse.json(
      { error: "Failed to build Fix-Pack ZIP archive." },
      { status: 500 },
    );
  }
}
