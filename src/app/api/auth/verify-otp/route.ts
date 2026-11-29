import { NextResponse } from "next/server";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { otpCodes, users } from "@/db/schema";
import { hashOtpCode, timingSafeEqualHex } from "@/lib/auth/crypto";
import {
  claimAnonymousScans,
  createSessionForUser,
  getClientIp,
  mapUserToProfile,
} from "@/lib/auth/session";

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Valid email required.").max(254),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the 6-digit numeric code."),
});

const MAX_VERIFY_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = verifyOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid verification input." },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const code = parsed.data.code;
    const now = new Date();
    const db = getDb();

    const activeRows = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.email, email),
          isNull(otpCodes.consumedAt),
          gt(otpCodes.expiresAt, now),
        ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    const otpRow = activeRows[0];
    if (!otpRow) {
      return NextResponse.json(
        { error: "Verification code expired or invalid. Please request a new code." },
        { status: 401 },
      );
    }

    if (otpRow.attempts >= MAX_VERIFY_ATTEMPTS) {
      await db
        .update(otpCodes)
        .set({ consumedAt: now })
        .where(eq(otpCodes.id, otpRow.id));

      return NextResponse.json(
        { error: "Maximum verification attempts exceeded. Please request a new code." },
        { status: 429 },
      );
    }

    const expectedHash = hashOtpCode(email, code);
    const isValid = timingSafeEqualHex(expectedHash, otpRow.codeHash);

    if (!isValid) {
      const nextAttempts = otpRow.attempts + 1;
      await db
        .update(otpCodes)
        .set({
          attempts: nextAttempts,
          consumedAt: nextAttempts >= MAX_VERIFY_ATTEMPTS ? now : null,
        })
        .where(eq(otpCodes.id, otpRow.id));

      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - nextAttempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
              : "Too many failed attempts. Please request a new 6-digit code.",
        },
        { status: 401 },
      );
    }

    // Consume OTP immediately so it cannot be replayed
    await db
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(eq(otpCodes.id, otpRow.id));

    // Upsert user record
    const existingUsers = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let user = existingUsers[0];
    if (!user) {
      const inserted = await db
        .insert(users)
        .values({
          email,
          plan: "free",
          lastLoginAt: now,
        })
        .returning();
      user = inserted[0]!;
    } else {
      const updated = await db
        .update(users)
        .set({ lastLoginAt: now })
        .where(eq(users.id, user.id))
        .returning();
      user = updated[0]!;
    }

    // Create HttpOnly sliding session cookie
    await createSessionForUser({
      userId: user.id,
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent"),
    });

    // Claim any anonymous scans created prior to login
    const claimedScans = await claimAnonymousScans(user.id);

    return NextResponse.json({
      ok: true,
      user: mapUserToProfile(user),
      claimedScans,
    });
  } catch (err) {
    console.error("[auth/verify-otp] Error:", err);
    return NextResponse.json(
      { error: "Unable to verify code right now. Please try again." },
      { status: 500 },
    );
  }
}
