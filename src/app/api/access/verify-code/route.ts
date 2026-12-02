import { NextResponse } from "next/server";
import { z } from "zod";
import { hashOtpCode, timingSafeEqualHex } from "@/lib/auth/crypto";
import { getClientIp } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { checkRateLimit, getRedis } from "@/lib/redis";
import {
  ACCESS_GATE_COOKIE_MAX_AGE_SEC,
  ACCESS_GATE_COOKIE_NAME,
  NOINDEX_ROBOTS_HEADER,
  computePreviewOtpRedisKey,
  createEmailAccessGateCookieValue,
  isAccessGateEnabled,
  isEmailWhitelistedForAccessGate,
  sanitizeAccessNextPath,
} from "@/lib/security/access-gate";

const MAX_VERIFY_ATTEMPTS = 5;

const verifyCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(254)
    .transform((v) => v.toLowerCase()),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the 6-digit access code from your email."),
  next: z.string().max(512).optional(),
});

interface StoredPreviewOtp {
  codeHash: string;
  attempts: number;
}

export async function POST(request: Request) {
  if (!isAccessGateEnabled()) {
    return NextResponse.json({ ok: true, redirectTo: "/" });
  }

  try {
    const ip = getClientIp(request);
    try {
      const ipLimit = await checkRateLimit({
        key: `access-verify-ip:${ip}`,
        limit: 15,
        windowSeconds: 900,
      });
      if (!ipLimit.allowed) {
        return NextResponse.json(
          {
            error:
              "Too many verification attempts. Please wait a few minutes before trying again.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(ipLimit.retryAfterSeconds),
              "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
            },
          },
        );
      }
    } catch (rlErr) {
      console.error("[api/access/verify-code] Rate limit error:", rlErr);
    }

    const body = await request.json().catch(() => null);
    const parsed = verifyCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        {
          status: 400,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    const { email, code } = parsed.data;
    if (!isEmailWhitelistedForAccessGate(email)) {
      return NextResponse.json(
        { error: "Invalid or expired access code. Please request a new code." },
        {
          status: 401,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    const redis = getRedis();
    const redisKey = computePreviewOtpRedisKey(email);
    const raw = await redis.get(redisKey);
    if (!raw) {
      return NextResponse.json(
        { error: "Invalid or expired access code. Please request a new code." },
        {
          status: 401,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    let stored: StoredPreviewOtp;
    try {
      stored = JSON.parse(raw) as StoredPreviewOtp;
    } catch {
      await redis.del(redisKey);
      return NextResponse.json(
        { error: "Invalid or expired access code. Please request a new code." },
        {
          status: 401,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    const candidateHash = hashOtpCode(email, code);
    const valid = timingSafeEqualHex(candidateHash, stored.codeHash);

    if (!valid) {
      const nextAttempts = (stored.attempts ?? 0) + 1;
      if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
        await redis.del(redisKey);
      } else {
        const ttl = await redis.ttl(redisKey);
        await redis.set(
          redisKey,
          JSON.stringify({ codeHash: stored.codeHash, attempts: nextAttempts }),
          "EX",
          ttl > 0 ? ttl : 300,
        );
      }
      return NextResponse.json(
        { error: "Invalid or expired access code. Please check your email and try again." },
        {
          status: 401,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    // Single-use OTP: consume immediately
    await redis.del(redisKey);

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
      createEmailAccessGateCookieValue(email),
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
    console.error("[api/access/verify-code POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to verify access code right now." },
      {
        status: 500,
        headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
      },
    );
  }
}
