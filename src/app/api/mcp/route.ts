import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scans } from "@/db/schema";
import { authenticateApiKey } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { enqueueScanJob } from "@/lib/queue";
import { checkRateLimit } from "@/lib/redis";
import { buildFixPackFiles } from "@/lib/scanner/fix-pack";
import { assertSafeUrl, SsrfBlockedError } from "@/lib/security/ssrf-guard";
import { mapScanRowToResult } from "@/lib/utils/scan-mapper";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { normalizeDomain, normalizeTargetUrl } from "@/lib/utils/url";

const MCP_PROTOCOL_VERSION = "2025-03-26";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const jsonRpcSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1).max(128),
  params: z.record(z.string(), z.unknown()).optional(),
});

const auditUrlArgsSchema = z.object({
  url: z.string().trim().min(3).max(2048),
  waitForCompletion: z.boolean().optional().default(true),
  forceFresh: z.boolean().optional().default(false),
});

const getReportArgsSchema = z
  .object({
    scanId: z.string().trim().optional(),
    domain: z.string().trim().min(2).max(253).optional(),
  })
  .refine((v) => Boolean(v.scanId || v.domain), {
    message: "Provide either `scanId` or `domain`.",
  });

const generateKitArgsSchema = z.object({
  scanId: z.string().trim().regex(UUID_REGEX, "Valid scanId UUID is required."),
});

export const PARSORY_MCP_TOOLS = [
  {
    name: "parsory_audit_url",
    description:
      "Queue and optionally wait for a deterministic dual-fetch (Raw HTTP vs. Headless Chromium) Agent-Readability & Open-Protocol audit on any public URL.",
    inputSchema: {
      type: "object",
      required: ["url"],
      properties: {
        url: {
          type: "string",
          description: "Public http(s) URL to audit (SSRF-shielded).",
        },
        waitForCompletion: {
          type: "boolean",
          description:
            "When true (default), waits up to 12 seconds for the scan to complete before returning.",
          default: true,
        },
        forceFresh: {
          type: "boolean",
          description: "Bypass the 15-minute fresh-scan cache and run a new Chromium render.",
          default: false,
        },
      },
    },
  },
  {
    name: "parsory_get_report",
    description:
      "Retrieve the full unlocked Parsory report (3-pillar scores, Open-Protocol matrix, SSR retention, checks, entities, and Generative-UI preview) by scanId or domain.",
    inputSchema: {
      type: "object",
      properties: {
        scanId: {
          type: "string",
          description: "UUID of a completed Parsory scan.",
        },
        domain: {
          type: "string",
          description: "Domain name (e.g. example.com) to fetch the latest completed report.",
        },
      },
    },
  },
  {
    name: "parsory_generate_headless_kit",
    description:
      "Generate the complete 10-file host-agnostic Headless Transformation Kit (llms.txt, llms-full.txt, MCP Server Card, RFC 9727 API Catalog, MCP server starter, Markdown/Link middleware, Schema.org JSON-LD, robots Content-Signal patch, AI-IDE prompt & SHA-256 manifest).",
    inputSchema: {
      type: "object",
      required: ["scanId"],
      properties: {
        scanId: {
          type: "string",
          description: "UUID of a completed Parsory scan.",
        },
      },
    },
  },
] as const;

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json({
    jsonrpc: "2.0",
    id: id ?? null,
    result,
  });
}

function rpcError(
  id: string | number | null | undefined,
  code: number,
  message: string,
  httpStatus = 200,
) {
  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message },
    },
    { status: httpStatus },
  );
}

function toolTextResult(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: "text",
        text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
      },
    ],
    ...(isError ? { isError: true } : {}),
  };
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAuditUrlTool(
  rawArgs: unknown,
  userId: string,
  signal?: AbortSignal,
): Promise<ReturnType<typeof toolTextResult>> {
  const parsed = auditUrlArgsSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return toolTextResult(
      { error: parsed.error.issues[0]?.message ?? "Invalid arguments for parsory_audit_url." },
      true,
    );
  }

  let normalized: ReturnType<typeof normalizeTargetUrl>;
  try {
    normalized = normalizeTargetUrl(parsed.data.url);
    await assertSafeUrl(normalized.targetUrl);
  } catch (err) {
    if (err instanceof SsrfBlockedError) {
      return toolTextResult({ error: err.message, code: err.code }, true);
    }
    return toolTextResult(
      { error: err instanceof Error ? err.message : "Invalid target URL." },
      true,
    );
  }

  const db = getDb();

  // Check 15-minute fresh cache (SQL-enforced visibility guard: public or caller-owned)
  if (!parsed.data.forceFresh) {
    const recentRows = await db
      .select()
      .from(scans)
      .where(
        and(
          eq(scans.targetUrl, normalized.targetUrl),
          eq(scans.status, "completed"),
          or(eq(scans.isPublic, true), eq(scans.userId, userId)),
        ),
      )
      .orderBy(desc(scans.completedAt))
      .limit(1);

    const recent = recentRows[0];
    const ageMs = recent?.completedAt
      ? Date.now() - new Date(recent.completedAt).getTime()
      : Infinity;

    if (recent && ageMs < 15 * 60 * 1000) {
      const mapped = mapScanRowToResult({ ...recent, deepUnlocked: true });
      return toolTextResult({
        cached: true,
        scanId: mapped.id,
        status: mapped.status,
        domain: mapped.normalizedDomain,
        reportUrl: `${getPublicAppOrigin()}/scan/${mapped.id}`,
        scores: {
          agentReadability: mapped.agentReadabilityScore,
          metadataIntegrity: mapped.metadataIntegrityScore,
          pillars: mapped.machineOutputJson?.pillars ?? null,
        },
        openProtocols: mapped.machineOutputJson?.openProtocols ?? null,
        generativeUiPreview: mapped.machineOutputJson?.generativeUiPreview ?? null,
        checks: mapped.checks,
      });
    }
  }

  const inserted = await db
    .insert(scans)
    .values({
      userId,
      targetUrl: normalized.targetUrl,
      normalizedDomain: normalized.normalizedDomain,
      status: "queued",
      filterMode: "full",
      isPublic: false,
      deepUnlocked: true,
    })
    .returning();

  const row = inserted[0]!;
  await enqueueScanJob({
    scanId: row.id,
    targetUrl: normalized.targetUrl,
    normalizedDomain: normalized.normalizedDomain,
    filterMode: "full",
  });

  if (parsed.data.waitForCompletion) {
    const deadline = Date.now() + 12_000;
    while (Date.now() < deadline && !signal?.aborted) {
      await sleep(1_000);
      if (signal?.aborted) break;
      const [current] = await db
        .select()
        .from(scans)
        .where(eq(scans.id, row.id))
        .limit(1);

      if (current && (current.status === "completed" || current.status === "failed")) {
        const mapped = mapScanRowToResult({ ...current, deepUnlocked: true });
        return toolTextResult(
          {
            cached: false,
            scanId: mapped.id,
            status: mapped.status,
            errorMessage: mapped.errorMessage,
            domain: mapped.normalizedDomain,
            reportUrl: `${getPublicAppOrigin()}/scan/${mapped.id}`,
            scores: {
              agentReadability: mapped.agentReadabilityScore,
              metadataIntegrity: mapped.metadataIntegrityScore,
              pillars: mapped.machineOutputJson?.pillars ?? null,
            },
            openProtocols: mapped.machineOutputJson?.openProtocols ?? null,
            generativeUiPreview: mapped.machineOutputJson?.generativeUiPreview ?? null,
            checks: mapped.checks,
          },
          mapped.status === "failed",
        );
      }
    }
  }

  return toolTextResult({
    cached: false,
    scanId: row.id,
    status: "queued",
    domain: row.normalizedDomain,
    reportUrl: `${getPublicAppOrigin()}/scan/${row.id}`,
    message:
      "Scan is still processing. Call `parsory_get_report` with this `scanId` in a few seconds.",
  });
}

async function runGetReportTool(
  rawArgs: unknown,
  userId: string,
): Promise<ReturnType<typeof toolTextResult>> {
  const parsed = getReportArgsSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return toolTextResult(
      { error: parsed.error.issues[0]?.message ?? "Invalid arguments for parsory_get_report." },
      true,
    );
  }

  const db = getDb();
  let row: typeof scans.$inferSelect | undefined;

  if (parsed.data.scanId) {
    if (!UUID_REGEX.test(parsed.data.scanId)) {
      return toolTextResult({ error: "Invalid scanId UUID." }, true);
    }
    const rows = await db
      .select()
      .from(scans)
      .where(eq(scans.id, parsed.data.scanId))
      .limit(1);
    row = rows[0];
  } else if (parsed.data.domain) {
    const cleanDomain = normalizeDomain(parsed.data.domain);
    const rows = await db
      .select()
      .from(scans)
      .where(and(eq(scans.normalizedDomain, cleanDomain), eq(scans.status, "completed")))
      .orderBy(desc(scans.completedAt))
      .limit(5);
    row = rows.find((r) => r.isPublic || r.userId === userId);
  }

  if (!row || (!row.isPublic && row.userId !== userId)) {
    return toolTextResult({ error: "Scan report not found." }, true);
  }

  const mapped = mapScanRowToResult({ ...row, deepUnlocked: true });
  return toolTextResult({
    scanId: mapped.id,
    status: mapped.status,
    domain: mapped.normalizedDomain,
    targetUrl: mapped.targetUrl,
    reportUrl: `${getPublicAppOrigin()}/scan/${mapped.id}`,
    scores: {
      agentReadability: mapped.agentReadabilityScore,
      metadataIntegrity: mapped.metadataIntegrityScore,
      pillars: mapped.machineOutputJson?.pillars ?? null,
    },
    detectedStack: mapped.machineOutputJson?.detectedStack ?? null,
    openProtocols: mapped.machineOutputJson?.openProtocols ?? null,
    capabilities: mapped.machineOutputJson?.capabilities ?? [],
    generativeUiPreview: mapped.machineOutputJson?.generativeUiPreview ?? null,
    checks: mapped.checks,
    machineOutputJson: mapped.machineOutputJson,
  });
}

async function runGenerateKitTool(
  rawArgs: unknown,
  userId: string,
): Promise<ReturnType<typeof toolTextResult>> {
  const parsed = generateKitArgsSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return toolTextResult(
      { error: parsed.error.issues[0]?.message ?? "Invalid arguments for parsory_generate_headless_kit." },
      true,
    );
  }

  const db = getDb();
  const [row] = await db
    .select()
    .from(scans)
    .where(eq(scans.id, parsed.data.scanId))
    .limit(1);

  if (!row || (!row.isPublic && row.userId !== userId)) {
    return toolTextResult({ error: "Scan report not found." }, true);
  }
  if (row.status !== "completed") {
    return toolTextResult({ error: `Scan status is '${row.status}', not completed yet.` }, true);
  }

  const mapped = mapScanRowToResult({ ...row, deepUnlocked: true });
  const files = buildFixPackFiles(mapped);

  return toolTextResult({
    scanId: mapped.id,
    domain: mapped.normalizedDomain,
    detectedStack: mapped.machineOutputJson?.detectedStack ?? "unknown",
    fileCount: files.length,
    files: files.map((file) => ({
      filename: file.filename,
      purpose: file.purpose,
      bytes: Buffer.byteLength(file.content, "utf8"),
      content: file.content,
    })),
  });
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth) {
      return rpcError(
        null,
        -32001,
        "Unauthorized. Provide a valid Pro API key (`Authorization: Bearer prs_live_...`).",
        401,
      );
    }

    if (auth.user.plan !== "pro") {
      return rpcError(
        null,
        -32002,
        "Pro Continuous plan (18.95 €/month) required for Remote MCP access.",
        402,
      );
    }

    const rate = await checkRateLimit({
      key: `api:mcp:${auth.apiKeyId}`,
      limit: Math.max(60, env.scanProRateLimitMax),
      windowSeconds: 3600,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32029,
            message: "Remote MCP rate limit exceeded. Retry shortly.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = jsonRpcSchema.safeParse(body);
    if (!parsed.success) {
      return rpcError(null, -32600, "Invalid JSON-RPC 2.0 request payload.", 400);
    }

    const { id, method, params } = parsed.data;

    if (method.startsWith("notifications/")) {
      return new NextResponse(null, { status: 202 });
    }

    switch (method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: "parsory",
            title: "Parsory Headless Surface Compiler & Hosted MCP Layer",
            version: "1.1.0",
          },
          instructions:
            "Use parsory_audit_url to audit any public URL with Raw HTTP vs. Chromium rendering, parsory_get_report for full telemetry, and parsory_generate_headless_kit to output host-agnostic Agent-Readiness files.",
        });

      case "ping":
        return rpcResult(id, {});

      case "tools/list":
        return rpcResult(id, { tools: PARSORY_MCP_TOOLS });

      case "tools/call": {
        const toolName = typeof params?.name === "string" ? params.name : "";
        const toolArgs = params?.arguments ?? {};

        if (toolName === "parsory_audit_url") {
          return rpcResult(
            id,
            await runAuditUrlTool(toolArgs, auth.user.id, request.signal),
          );
        }
        if (toolName === "parsory_get_report") {
          return rpcResult(id, await runGetReportTool(toolArgs, auth.user.id));
        }
        if (toolName === "parsory_generate_headless_kit") {
          return rpcResult(id, await runGenerateKitTool(toolArgs, auth.user.id));
        }
        return rpcError(id, -32602, `Unknown MCP tool: ${toolName || "(missing)"}`);
      }

      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    console.error("[api/mcp POST] Error:", err);
    return rpcError(null, -32603, "Internal MCP server error.", 500);
  }
}

export async function GET() {
  const origin = getPublicAppOrigin();
  return NextResponse.json({
    server: "parsory",
    version: "1.1.0",
    transport: "streamable-http",
    protocolVersion: MCP_PROTOCOL_VERSION,
    endpoint: `${origin}/api/mcp`,
    serverCard: `${origin}/.well-known/mcp/server-card.json`,
    authentication: "Bearer prs_live_* (Pro Continuous)",
    tools: PARSORY_MCP_TOOLS.map((t) => t.name),
  });
}
