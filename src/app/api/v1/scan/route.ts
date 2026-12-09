import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { authenticateApiKey } from "@/lib/auth/session";
import { enqueueScanJob } from "@/lib/queue";
import { checkRateLimit } from "@/lib/redis";
import { assertSafeUrl, SsrfBlockedError } from "@/lib/security/ssrf-guard";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { normalizeTargetUrl } from "@/lib/utils/url";

const apiScanSchema = z.object({
  url: z.string().trim().min(3).max(2048),
  filterMode: z.enum(["full", "dom", "signals", "agent"]).optional().default("full"),
  isPublic: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth) {
      return NextResponse.json(
        {
          error:
            "Unauthorized. Provide a valid Bearer token (`Authorization: Bearer prs_live_...`).",
        },
        { status: 401 },
      );
    }

    if (auth.user.plan !== "pro") {
      return NextResponse.json(
        {
          error:
            "Programmatic CI/CD API scans require an active Pro Continuous plan (18.95 €/month).",
          code: "PAYMENT_REQUIRED",
        },
        { status: 402 },
      );
    }

    const rate = await checkRateLimit({
      key: `api:v1:scan:${auth.apiKeyId}`,
      limit: 60,
      windowSeconds: 3600,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "API rate limit exceeded (60 scans / hour per key)." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = apiScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload." },
        { status: 400 },
      );
    }

    let normalized: ReturnType<typeof normalizeTargetUrl>;
    try {
      normalized = normalizeTargetUrl(parsed.data.url);
      await assertSafeUrl(normalized.targetUrl);
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        return NextResponse.json(
          { error: err.message, code: err.code },
          { status: 400 },
        );
      }
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid URL." },
        { status: 400 },
      );
    }

    const db = getDb();
    const inserted = await db
      .insert(scans)
      .values({
        userId: auth.user.id,
        targetUrl: normalized.targetUrl,
        normalizedDomain: normalized.normalizedDomain,
        status: "queued",
        filterMode: parsed.data.filterMode,
        isPublic: parsed.data.isPublic,
        deepUnlocked: auth.user.plan === "pro",
      })
      .returning();

    const row = inserted[0]!;
    await enqueueScanJob({
      scanId: row.id,
      targetUrl: normalized.targetUrl,
      normalizedDomain: normalized.normalizedDomain,
      filterMode: parsed.data.filterMode,
    });

    const origin = getPublicAppOrigin();
    return NextResponse.json(
      {
        scanId: row.id,
        status: row.status,
        domain: row.normalizedDomain,
        resultUrl: `${origin}/api/scan/${row.id}`,
        streamUrl: `${origin}/api/scan/${row.id}/stream`,
        reportUrl: `${origin}/scan/${row.id}`,
      },
      { status: 202 },
    );
  } catch (err) {
    console.error("[api/v1/scan POST] Error:", err);
    return NextResponse.json(
      { error: "Failed to queue API scan." },
      { status: 500 },
    );
  }
}
