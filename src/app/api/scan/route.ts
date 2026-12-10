import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import {
  ensureAnonToken,
  getAnonToken,
  getClientIp,
  getCurrentUser,
} from "@/lib/auth/session";
import { env } from "@/lib/env";
import {
  hasDeepReportAccess,
  redactScanResultForViewer,
} from "@/lib/billing/entitlements";
import { enqueueScanJob } from "@/lib/queue";
import { checkRateLimit, getCachedScanId } from "@/lib/redis";
import { assertSafeUrl, SsrfBlockedError } from "@/lib/security/ssrf-guard";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";
import { normalizeTargetUrl } from "@/lib/utils/url";

const createScanSchema = z.object({
  url: z.string().trim().min(3, "Please enter a valid URL.").max(2048),
  filterMode: z.enum(["full", "dom", "signals", "agent"]).optional().default("full"),
  forceRescan: z.boolean().optional().default(false),
  isPublic: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = createScanSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid scan request." },
        { status: 400 },
      );
    }

    let normalized: ReturnType<typeof normalizeTargetUrl>;
    try {
      normalized = normalizeTargetUrl(parsed.data.url);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid URL." },
        { status: 400 },
      );
    }

    // Immediate SSRF Shield check BEFORE rate-limit quota burn or DB insert
    try {
      await assertSafeUrl(normalized.targetUrl);
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        return NextResponse.json(
          {
            error: err.message,
            code: err.code,
          },
          { status: 400 },
        );
      }
      throw err;
    }

    const user = await getCurrentUser();
    const clientIp = getClientIp(request);

    // Tiered rate limiting: Pro > Signed-in Free > Anonymous IP
    const rateLimitConfig =
      user?.plan === "pro"
        ? {
            key: `scan:pro:${user.id}`,
            limit: env.scanProRateLimitMax,
            windowSeconds: env.scanIpRateLimitWindowSec,
          }
        : user
          ? {
              key: `scan:user:${user.id}`,
              limit: env.scanAuthRateLimitMax,
              windowSeconds: env.scanIpRateLimitWindowSec,
            }
          : {
              key: `scan:ip:${clientIp}`,
              limit: env.scanIpRateLimitMax,
              windowSeconds: env.scanIpRateLimitWindowSec,
            };

    const rate = await checkRateLimit(rateLimitConfig);

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Scan rate limit reached for this window. Please wait a few minutes or upgrade to Pro Continuous for higher throughput.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const anonToken = user ? await getAnonToken() : await ensureAnonToken();
    const db = getDb();

    // Optional 24h Redis scan result cache when not forcing a rescan (public scans only)
    if (!parsed.data.forceRescan && parsed.data.isPublic) {
      const cacheKey = `${normalized.normalizedDomain}:${parsed.data.filterMode}:${Buffer.from(normalized.targetUrl).toString("base64url").slice(0, 64)}`;
      const cachedScanId = await getCachedScanId(cacheKey);
      if (cachedScanId) {
        const cachedRows = await db
          .select()
          .from(scans)
          .where(
            and(
              eq(scans.id, cachedScanId),
              eq(scans.status, "completed"),
              eq(scans.isPublic, true),
            ),
          )
          .limit(1);
        const cached = cachedRows[0];
        if (cached) {
          const unlocked = hasDeepReportAccess(user, cached);
          return NextResponse.json({
            scanId: cached.id,
            cached: true,
            scan: redactScanResultForViewer(mapScanRowToResult(cached), unlocked),
          });
        }
      }
    }

    const inserted = await db
      .insert(scans)
      .values({
        userId: user?.id ?? null,
        anonToken: anonToken ?? null,
        targetUrl: normalized.targetUrl,
        normalizedDomain: normalized.normalizedDomain,
        status: "queued",
        filterMode: parsed.data.filterMode,
        isPublic: parsed.data.isPublic,
        deepUnlocked: user?.plan === "pro",
      })
      .returning();

    const row = inserted[0]!;

    await enqueueScanJob({
      scanId: row.id,
      targetUrl: normalized.targetUrl,
      normalizedDomain: normalized.normalizedDomain,
      filterMode: parsed.data.filterMode,
    });

    return NextResponse.json(
      {
        scanId: row.id,
        cached: false,
        scan: mapScanRowToResult(row),
      },
      { status: 202 },
    );
  } catch (err) {
    console.error("[api/scan POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to queue website scan right now." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope");
    const rawLimit = Number(searchParams.get("limit") ?? 20);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
      : 20;
    const db = getDb();

    if (scope === "public") {
      const [user, rows] = await Promise.all([
        getCurrentUser(),
        db
          .select()
          .from(scans)
          .where(and(eq(scans.isPublic, true), eq(scans.status, "completed")))
          .orderBy(desc(scans.createdAt))
          .limit(limit),
      ]);

      return NextResponse.json({
        scans: rows.map((row) =>
          redactScanResultForViewer(
            mapScanRowToResult(row),
            hasDeepReportAccess(user, row),
          ),
        ),
      });
    }

    const user = await getCurrentUser();
    const anonToken = await getAnonToken();

    if (!user && !anonToken) {
      return NextResponse.json({ scans: [] });
    }

    const condition =
      user && anonToken
        ? or(eq(scans.userId, user.id), eq(scans.anonToken, anonToken))
        : user
          ? eq(scans.userId, user.id)
          : eq(scans.anonToken, anonToken!);

    const rows = await db
      .select()
      .from(scans)
      .where(condition)
      .orderBy(desc(scans.createdAt))
      .limit(limit);

    return NextResponse.json({
      scans: rows.map((row) =>
        redactScanResultForViewer(
          mapScanRowToResult(row),
          hasDeepReportAccess(user, row),
        ),
      ),
    });
  } catch (err) {
    console.error("[api/scan GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load scan history." },
      { status: 500 },
    );
  }
}
