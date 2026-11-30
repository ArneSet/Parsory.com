import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { otpCodes } from "@/db/schema";
import { checkRateLimit } from "@/lib/redis";
import { generateSixDigitOtp, hashOtpCode } from "@/lib/auth/crypto";
import { sendOtpEmail } from "@/lib/auth/email";
import { getClientIp } from "@/lib/auth/session";

const requestOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
});

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RATE_LIMIT_MAX = 3;
const OTP_RATE_LIMIT_WINDOW_SEC = 600; // 10 minutes

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = requestOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email address." },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const clientIp = getClientIp(request);

    // Rate-limit: max 3 codes per 10 mins per email AND per IP via Redis
    const [emailLimit, ipLimit] = await Promise.all([
      checkRateLimit({
        key: `otp:email:${email}`,
        limit: OTP_RATE_LIMIT_MAX,
        windowSeconds: OTP_RATE_LIMIT_WINDOW_SEC,
      }),
      checkRateLimit({
        key: `otp:ip:${clientIp}`,
        limit: OTP_RATE_LIMIT_MAX,
        windowSeconds: OTP_RATE_LIMIT_WINDOW_SEC,
      }),
    ]);

    if (!emailLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(
        emailLimit.retryAfterSeconds,
        ipLimit.retryAfterSeconds,
      );
      return NextResponse.json(
        {
          error:
            "Too many verification codes requested. Please wait a few minutes and try again.",
          retryAfterSeconds: retryAfter,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter) },
        },
      );
    }

    const code = generateSixDigitOtp();
    const codeHash = hashOtpCode(email, code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    const db = getDb();
    // Consume any older unconsumed codes for this email so only the newest code is active
    await db
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(and(eq(otpCodes.email, email), isNull(otpCodes.consumedAt)));

    await db.insert(otpCodes).values({
      email,
      codeHash,
      attempts: 0,
      expiresAt,
    });

    const delivery = await sendOtpEmail({ email, code });

    return NextResponse.json({
      ok: true,
      email,
      expiresInSeconds: 600,
      deliveryMode: delivery.deliveredVia,
    });
  } catch (err) {
    console.error("[auth/request-otp] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to send verification code right now.",
      },
      { status: 500 },
    );
  }
}
