import { cookies } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { apiKeys, scans, sessions, users, type UserRow } from "@/db/schema";
import { env } from "@/lib/env";
import { generateOpaqueToken, hashSecret } from "./crypto";
import type { UserProfile } from "@/types/scan";

export const SESSION_COOKIE_NAME = "parsory_session";
export const ANON_COOKIE_NAME = "parsory_anon_token";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days sliding
const SESSION_REFRESH_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000; // slide if <15d remaining
const ANON_TTL_SECONDS = 30 * 24 * 60 * 60;

export function mapUserToProfile(user: UserRow): UserProfile {
  return {
    id: user.id,
    email: user.email,
    plan: user.plan,
    auditPassCredits: user.auditPassCredits ?? 0,
    stripeSubscriptionStatus: user.stripeSubscriptionStatus ?? null,
    subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd
      ? user.subscriptionCurrentPeriodEnd.toISOString()
      : null,
    cancelAtPeriodEnd: user.cancelAtPeriodEnd ?? false,
    hasStripeCustomer: Boolean(user.stripeCustomerId),
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

export async function createSessionForUser(params: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const db = getDb();
  const token = generateOpaqueToken(32);
  const tokenHash = hashSecret(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId: params.userId,
    tokenHash,
    ipAddress: params.ipAddress ?? null,
    userAgent: params.userAgent?.slice(0, 512) ?? null,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function getCurrentUser(): Promise<UserRow | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSecret(rawToken);
  const db = getDb();
  const now = new Date();

  const rows = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const match = rows[0];
  if (!match) return null;

  // Sliding 30-day TTL refresh when past halfway point
  if (match.session.expiresAt.getTime() - now.getTime() < SESSION_REFRESH_THRESHOLD_MS) {
    const nextExpiry = new Date(now.getTime() + SESSION_TTL_MS);
    try {
      await db
        .update(sessions)
        .set({ expiresAt: nextExpiry })
        .where(eq(sessions.id, match.session.id));
    } catch {
      // Non-fatal in read-only Server Component renders
    }
  }

  return match.user;
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashSecret(rawToken);
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getAnonToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ANON_COOKIE_NAME)?.value ?? null;
}

export async function ensureAnonToken(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(ANON_COOKIE_NAME)?.value;
  if (existing && existing.length >= 16) {
    return existing;
  }

  const created = generateOpaqueToken(24);
  cookieStore.set(ANON_COOKIE_NAME, created, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: ANON_TTL_SECONDS,
  });
  return created;
}

/**
 * Links all previously executed anonymous scans matching `parsory_anon_token` to the verified user.
 */
export async function claimAnonymousScans(userId: string): Promise<number> {
  const anonToken = await getAnonToken();
  if (!anonToken) return 0;

  const db = getDb();
  const claimed = await db
    .update(scans)
    .set({ userId })
    .where(and(eq(scans.anonToken, anonToken), isNull(scans.userId)))
    .returning({ id: scans.id });

  return claimed.length;
}

/**
 * Authenticates programmatic API requests via `Authorization: Bearer prs_live_...`
 */
export async function authenticateApiKey(
  request: Request,
): Promise<{ user: UserRow; apiKeyId: string } | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token.startsWith("prs_live_")) return null;

  const keyHash = hashSecret(token);
  const db = getDb();

  const rows = await db
    .select({
      apiKey: apiKeys,
      user: users,
    })
    .from(apiKeys)
    .innerJoin(users, eq(apiKeys.userId, users.id))
    .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
    .limit(1);

  const match = rows[0];
  if (!match) return null;

  await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, match.apiKey.id));

  return { user: match.user, apiKeyId: match.apiKey.id };
}
