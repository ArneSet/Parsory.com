import { NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { checkRateLimit } from "@/lib/redis";
import {
  ACCESS_GATE_COOKIE_MAX_AGE_SEC,
  ACCESS_GATE_COOKIE_NAME,
  NOINDEX_ROBOTS_HEADER,
  createAccessGateCookieValue,
  isAccessGateEnabled,
  matchAccessGateCode,
  sanitizeAccessNextPath,
} from "@/lib/security/access-gate";

const unlockSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Please enter an invite code.")
    .max(256, "Invite code is too long."),
  next: z.string().max(512).optional(),
});

export async function POST(request: Request) {
  if (!isAccessGateEnabled()) {
    return NextResponse.json({ ok: true, redirectTo: "/" });
  }

  try {
    const ip = getClientIp(request);
    try {
      const rl = await checkRateLimit({
        key: `access-gate:${ip}`,
        limit: 15,
        windowSeconds: 900,
      });
      if (!rl.allowed) {
        return NextResponse.json(
          {
            error:
              "Too many access attempts. Please wait a few minutes before trying again.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(rl.retryAfterSeconds),
              "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
            },
          },
        );
      }
    } catch (rlErr) {
      console.error("[api/access/unlock] Rate limiter unavailable:", rlErr);
    }

    const body = await request.json().catch(() => null);
    const parsed = unlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        {
          status: 400,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    const matchedCode = matchAccessGateCode(parsed.data.code);
    if (!matchedCode) {
      return NextResponse.json(
        {
          error:
            "Invalid invite code. Verify your code or use your personal invite link.",
        },
        {
          status: 401,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    const redirectTo = sanitizeAccessNextPath(parsed.data.next);
    const res = NextResponse.json(
      { ok: true, redirectTo },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
        },
      },
    );

    res.cookies.set(
      ACCESS_GATE_COOKIE_NAME,
      createAccessGateCookieValue(matchedCode),
      {
        httpOnly: true,
        secure: env.cookieSecure,
        sameSite: "lax",
        path: "/",
        maxAge: ACCESS_GATE_COOKIE_MAX_AGE_SEC,
      },
    );

    return res;
  } catch (err) {
    console.error("[api/access/unlock POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to verify access code right now." },
      { status: 500 },
    );
  }
}
