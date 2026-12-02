import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import {
  ACCESS_GATE_COOKIE_NAME,
  NOINDEX_ROBOTS_HEADER,
} from "@/lib/security/access-gate";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
      },
    },
  );

  res.cookies.set(ACCESS_GATE_COOKIE_NAME, "", {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return res;
}
