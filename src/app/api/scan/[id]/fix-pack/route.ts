import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { getAnonToken, getCurrentUser } from "@/lib/auth/session";
import { unlockScanWithEntitlement } from "@/lib/billing/entitlements";
import { checkRateLimit } from "@/lib/redis";
import { generateFixPackZip } from "@/lib/scanner/fix-pack";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const [user, anonToken] = await Promise.all([
      getCurrentUser(),
      getAnonToken(),
    ]);

    if (!user) {
      return NextResponse.json(
        {
          error: "Authentication required to download the Headless Transformation Kit ZIP.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 },
      );
    }

    const rate = await checkRateLimit({
      key: `fixpack:user:${user.id}`,
      limit: 30,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many Headless Kit downloads. Please wait a few minutes.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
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

    // Prevent private-scan IDOR
    if (!row.isPublic) {
      const isOwner =
        row.userId === user.id || (anonToken && row.anonToken === anonToken);
      if (!isOwner) {
        return NextResponse.json({ error: "Scan not found." }, { status: 404 });
      }
    }

    if (row.status !== "completed") {
      return NextResponse.json(
        { error: "Scan is not completed yet." },
        { status: 409 },
      );
    }

    // Enforce Pro Continuous or Deep Audit Pass credit entitlement
    const entitlement = await unlockScanWithEntitlement({
      userId: user.id,
      scanId: row.id,
    });
    if (!entitlement.unlocked) {
      return NextResponse.json(
        {
          error:
            "Unlock this 10-file Headless Transformation Kit ZIP with a Headless Kit Pass (8.99 € one-time, 3 unlocks) or Pro Continuous (18.95 €/month).",
          code: "PAYMENT_REQUIRED",
        },
        { status: 402 },
      );
    }

    const scanResult = mapScanRowToResult({ ...row, deepUnlocked: true });
    const { filename, buffer } = await generateFixPackZip(scanResult);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "Content-Length": String(buffer.byteLength),
        "X-Parsory-Unlocked-Scan-Id": entitlement.unlockedScanId ?? row.id,
      },
    });
  } catch (err) {
    console.error("[api/scan/[id]/fix-pack GET] Error:", err);
    return NextResponse.json(
      { error: "Failed to build Headless Transformation Kit ZIP archive." },
      { status: 500 },
    );
  }
}
