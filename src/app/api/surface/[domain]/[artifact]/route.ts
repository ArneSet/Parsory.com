import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/redis";
import {
  compileHostedSurface,
  resolveActiveHostedSurface,
} from "@/lib/surface/compiler";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { isValidDomainSlug, normalizeDomain } from "@/lib/utils/url";

export const dynamic = "force-dynamic";

const ALLOWED_ARTIFACTS = new Set([
  "llms.txt",
  "llms-full.txt",
  "server-card.json",
  "api-catalog",
]);

function decodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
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

export async function GET(
  request: Request,
  context: { params: Promise<{ domain: string; artifact: string }> },
) {
  const { domain: rawDomain, artifact: rawArtifact } = await context.params;
  const domain = normalizeDomain(decodeSegment(rawDomain));
  const artifact = decodeSegment(rawArtifact);

  if (!isValidDomainSlug(domain) || !ALLOWED_ARTIFACTS.has(artifact)) {
    return NextResponse.json(
      { error: "Unknown hosted surface domain or artifact." },
      { status: 404 },
    );
  }

  const rate = await checkRateLimit({
    key: `surface:artifact:${getClientIp(request)}:${domain}`,
    limit: 120,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  const resolved = await resolveActiveHostedSurface(domain);
  if (!resolved.active) {
    return NextResponse.json(
      {
        error:
          resolved.reason === "PRO_REQUIRED"
            ? `Hosted Headless Surface for ${domain} requires an active Parsory Pro Continuous plan (18.95 €/month) monitoring ${domain}.`
            : `No completed scan available for ${domain} yet.`,
        code:
          resolved.reason === "PRO_REQUIRED"
            ? "HOSTED_SURFACE_PRO_REQUIRED"
            : "NO_SCAN_FOUND",
      },
      { status: resolved.reason === "PRO_REQUIRED" ? 402 : 404 },
    );
  }

  const surface = compileHostedSurface(resolved.scan, getPublicAppOrigin());
  const baseHeaders: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=300",
    "X-Parsory-Surface": "compiled-read-only",
  };

  if (artifact === "llms.txt") {
    return new NextResponse(surface.llmsTxt, {
      status: 200,
      headers: { ...baseHeaders, "Content-Type": "text/markdown; charset=utf-8" },
    });
  }
  if (artifact === "llms-full.txt") {
    return new NextResponse(surface.llmsFullTxt, {
      status: 200,
      headers: { ...baseHeaders, "Content-Type": "text/markdown; charset=utf-8" },
    });
  }
  if (artifact === "server-card.json") {
    return new NextResponse(surface.serverCardJson, {
      status: 200,
      headers: { ...baseHeaders, "Content-Type": "application/json; charset=utf-8" },
    });
  }
  return new NextResponse(surface.apiCatalogJson, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Type":
        'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
    },
  });
}
