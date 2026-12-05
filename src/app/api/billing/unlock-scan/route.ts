import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { unlockScanWithEntitlement } from "@/lib/billing/entitlements";

const unlockSchema = z.object({
  scanId: z.string().uuid("Invalid scan ID."),
});

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required.", code: "AUTH_REQUIRED" },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = unlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 },
      );
    }

    const result = await unlockScanWithEntitlement({
      userId: user.id,
      scanId: parsed.data.scanId,
    });

    if (!result.unlocked) {
      if (result.reason === "SCAN_NOT_FOUND") {
        return NextResponse.json({ error: "Scan not found." }, { status: 404 });
      }
      return NextResponse.json(
        {
          error:
            "A Headless Kit Pass unlock (8.99 €) or Pro Continuous subscription (18.95 €/month) is required to unlock full 10-file Headless Kit downloads.",
          code: "PAYMENT_REQUIRED",
        },
        { status: 402 },
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/billing/unlock-scan POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to unlock scan right now." },
      { status: 500 },
    );
  }
}
