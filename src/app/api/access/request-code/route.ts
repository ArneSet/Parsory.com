import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateSixDigitOtp,
  hashOtpCode,
  hashSecret,
} from "@/lib/auth/crypto";
import { sendPreviewAccessCodeEmail } from "@/lib/auth/email";
import { getClientIp } from "@/lib/auth/session";
import { checkRateLimit, getRedis } from "@/lib/redis";
import {
  NOINDEX_ROBOTS_HEADER,
  computePreviewOtpRedisKey,
  isAccessGateEnabled,
  isEmailWhitelistedForAccessGate,
} from "@/lib/security/access-gate";

const PREVIEW_OTP_TTL_SECONDS = 600; // 10 minutes

const requestCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(254)
    .transform((v) => v.toLowerCase()),
});

const NEUTRAL_RESPONSE_MESSAGE =
  "If your email is on the private preview whitelist, we sent a 6-digit access code.";

export async function POST(request: Request) {
  if (!isAccessGateEnabled()) {
    return NextResponse.json({ ok: true, redirectTo: "/" });
  }

  try {
    const ip = getClientIp(request);
    try {
      const ipLimit = await checkRateLimit({
        key: `access-req-ip:${ip}`,
        limit: 10,
        windowSeconds: 900,
      });
      if (!ipLimit.allowed) {
        return NextResponse.json(
          { error: "Too many requests. Please wait a few minutes." },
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
      console.error("[api/access/request-code] IP rate limit error:", rlErr);
    }

    const body = await request.json().catch(() => null);
    const parsed = requestCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email address." },
        {
          status: 400,
          headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
        },
      );
    }

    const email = parsed.data.email;

    // Anti-enumeration: non-whitelisted emails return the exact same neutral 200 OK without sending mail
    if (!isEmailWhitelistedForAccessGate(email)) {
      return NextResponse.json(
        { ok: true, message: NEUTRAL_RESPONSE_MESSAGE },
        {
          status: 200,
          headers: {
            "Cache-Control": "private, no-store",
            "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
          },
        },
      );
    }

    try {
      const emailLimit = await checkRateLimit({
        key: `access-req-email:${hashSecret(email).slice(0, 16)}`,
        limit: 5,
        windowSeconds: 900,
      });
      if (!emailLimit.allowed) {
        return NextResponse.json(
          {
            error:
              "Too many codes requested for this address. Please wait a few minutes or check your inbox.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(emailLimit.retryAfterSeconds),
              "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
            },
          },
        );
      }
    } catch (rlErr) {
      console.error("[api/access/request-code] Email rate limit error:", rlErr);
    }

    const code = generateSixDigitOtp();
    const codeHash = hashOtpCode(email, code);
    const redisKey = computePreviewOtpRedisKey(email);

    await getRedis().set(
      redisKey,
      JSON.stringify({ codeHash, attempts: 0 }),
      "EX",
      PREVIEW_OTP_TTL_SECONDS,
    );

    await sendPreviewAccessCodeEmail({ email, code });

    return NextResponse.json(
      { ok: true, message: NEUTRAL_RESPONSE_MESSAGE },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": NOINDEX_ROBOTS_HEADER,
        },
      },
    );
  } catch (err) {
    console.error("[api/access/request-code POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to send access code right now. Please try again shortly." },
      {
        status: 500,
        headers: { "X-Robots-Tag": NOINDEX_ROBOTS_HEADER },
      },
    );
  }
}
