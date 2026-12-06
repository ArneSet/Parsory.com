import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/redis";
import {
  DOMAIN_SURFACE_MCP_TOOLS,
  SURFACE_MCP_PROTOCOL_VERSION,
  dispatchDomainSurfaceMcp,
  resolveActiveHostedSurface,
} from "@/lib/surface/compiler";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { isValidDomainSlug, normalizeDomain } from "@/lib/utils/url";

export const dynamic = "force-dynamic";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id",
  "X-Parsory-Surface": "compiled-read-only",
};

function decodeDomain(raw: string): string {
  try {
    return normalizeDomain(decodeURIComponent(raw));
  } catch {
    return "";
  }
}

function getClientIp(request: Request): string {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return "unknown";
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ domain: string }> },
) {
  const { domain: raw } = await context.params;
  const domain = decodeDomain(raw);
  if (!isValidDomainSlug(domain)) {
    return NextResponse.json(
      { error: "Invalid domain." },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const resolved = await resolveActiveHostedSurface(domain);
  if (!resolved.active) {
    return NextResponse.json(
      {
        error:
          resolved.reason === "PRO_REQUIRED"
            ? `Hosted Live MCP Surface for ${domain} requires an active Parsory Pro Continuous plan (18.95 €/month) monitoring ${domain}.`
            : `No completed scan found for ${domain} yet.`,
        code:
          resolved.reason === "PRO_REQUIRED"
            ? "HOSTED_SURFACE_PRO_REQUIRED"
            : "NO_SCAN_FOUND",
        pricingUrl: `${getPublicAppOrigin()}/pricing`,
      },
      {
        status: resolved.reason === "PRO_REQUIRED" ? 402 : 404,
        headers: CORS_HEADERS,
      },
    );
  }

  const origin = getPublicAppOrigin();
  return NextResponse.json(
    {
      compiledBy: "parsory",
      mode: "read-only-compiled-surface",
      domain,
      showcaseDemo: resolved.isShowcaseDemo,
      transport: "streamable-http",
      protocolVersion: SURFACE_MCP_PROTOCOL_VERSION,
      endpoint: `${origin}/api/surface/${encodeURIComponent(domain)}/mcp`,
      serverCard: `${origin}/api/surface/${encodeURIComponent(domain)}/server-card.json`,
      llmsTxt: `${origin}/api/surface/${encodeURIComponent(domain)}/llms.txt`,
      apiCatalog: `${origin}/api/surface/${encodeURIComponent(domain)}/api-catalog`,
      tools: DOMAIN_SURFACE_MCP_TOOLS.map((t) => t.name),
    },
    { status: 200, headers: CORS_HEADERS },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ domain: string }> },
) {
  try {
    const { domain: raw } = await context.params;
    const domain = decodeDomain(raw);
    if (!isValidDomainSlug(domain)) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32602, message: "Invalid domain slug." },
        },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const rate = await checkRateLimit({
      key: `surface:mcp:${getClientIp(request)}:${domain}`,
      limit: 120,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32029,
            message: "Hosted Surface rate limit exceeded. Retry shortly.",
          },
        },
        {
          status: 429,
          headers: {
            ...CORS_HEADERS,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        },
      );
    }

    const resolved = await resolveActiveHostedSurface(domain);
    if (!resolved.active) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: resolved.reason === "PRO_REQUIRED" ? -32002 : -32004,
            message:
              resolved.reason === "PRO_REQUIRED"
                ? `Hosted Live MCP Surface for ${domain} requires an active Parsory Pro Continuous subscription (18.95 €/month) with ${domain} monitored.`
                : `No completed scan available for ${domain} yet.`,
          },
        },
        {
          status: resolved.reason === "PRO_REQUIRED" ? 402 : 404,
          headers: CORS_HEADERS,
        },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const dispatched = dispatchDomainSurfaceMcp(
      resolved.scan,
      body,
      getPublicAppOrigin(),
    );

    if (dispatched.body === null) {
      return new NextResponse(null, {
        status: dispatched.status,
        headers: CORS_HEADERS,
      });
    }

    return NextResponse.json(dispatched.body, {
      status: dispatched.status,
      headers: CORS_HEADERS,
    });
  } catch (err) {
    console.error("[api/surface/[domain]/mcp POST] Error:", err);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32603, message: "Internal hosted surface error." },
      },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
