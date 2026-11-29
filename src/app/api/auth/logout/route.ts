import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/lib/auth/session";

export async function POST() {
  try {
    await destroyCurrentSession();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[auth/logout] Error:", err);
    return NextResponse.json(
      { error: "Failed to log out cleanly." },
      { status: 500 },
    );
  }
}
