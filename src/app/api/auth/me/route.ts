import { NextResponse } from "next/server";
import { getCurrentUser, mapUserToProfile } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, user: null });
    }
    return NextResponse.json({
      authenticated: true,
      user: mapUserToProfile(user),
    });
  } catch (err) {
    console.error("[auth/me] Error:", err);
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 500 },
    );
  }
}
