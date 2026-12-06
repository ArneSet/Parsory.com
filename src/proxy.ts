import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import {
  ACCESS_GATE_COOKIE_MAX_AGE_SEC,
  ACCESS_GATE_COOKIE_NAME,
  ACCESS_GATE_HEADER_NAME,
  NOINDEX_ROBOTS_HEADER,
  createAccessGateCookieValue,
  isAccessGateEnabled,
  isAccessGateExemptPath,
  matchAccessGateCode,
  sanitizeAccessNextPath,
  verifyAccessGateCookie,
} from "@/lib/security/access-gate";

const AGENT_LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</api-docs>; rel="service-doc"',
  '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</.well-known/mcp/server-card.json>; rel="https://modelcontextprotocol.io/rel/server-card"',
].join(", ");

function attachPreviewHeaders(
  response: NextResponse,
  gateActive: boolean,
): NextResponse {
  if (gateActive) {
    response.headers.set("X-Robots-Tag", NOINDEX_ROBOTS_HEADER);
  }
  return response;
}

/**
 * Next.js 16 Proxy:
 * 1. Enforces the optional invite-only Private Beta Access Gate (`ACCESS_GATE_ENABLED=true`)
 *    for protected Production testing while keeping `/api/health`, `/api/webhooks/stripe`,
 *    `/robots.txt`, and German statutory legal notices (`/impressum`, `/datenschutz`) reachable.
 * 2. Supports `Accept: text/markdown` content negotiation on `/` so AI agents receive
 *    Parsory's `/llms.txt` index directly as `text/markdown; charset=utf-8`.
 */
export function proxy(request: NextRequest) {
  const gateActive = isAccessGateEnabled();
  const { pathname, search } = request.nextUrl;

  if (gateActive) {
    // 1. Magic invite links (`https://parsory.com/?invite=<CODE>`) -> set HttpOnly cookie & strip query param
    if (request.method === "GET" && request.nextUrl.searchParams.has("invite")) {
      const inviteCandidate = request.nextUrl.searchParams.get("invite");
      const matchedCode = matchAccessGateCode(inviteCandidate);

      if (matchedCode) {
        const cleanUrl = request.nextUrl.clone();
        cleanUrl.searchParams.delete("invite");
        if (cleanUrl.pathname === "/access") {
          cleanUrl.pathname = sanitizeAccessNextPath(
            cleanUrl.searchParams.get("next"),
          );
          cleanUrl.searchParams.delete("next");
        }
        const redirectRes = NextResponse.redirect(cleanUrl, 307);
        redirectRes.cookies.set(
          ACCESS_GATE_COOKIE_NAME,
          createAccessGateCookieValue(matchedCode),
          {
            httpOnly: true,
            secure: env.cookieSecure,
            sameSite: "lax",
            path: "/",
            maxAge: ACCESS_GATE_COOKIE_MAX_AGE_SEC,
          },
        );
        redirectRes.headers.set("Cache-Control", "private, no-store");
        return attachPreviewHeaders(redirectRes, true);
      }

      const failUrl = new URL("/access?error=invalid", request.url);
      const failRes = NextResponse.redirect(failUrl, 307);
      failRes.headers.set("Cache-Control", "private, no-store");
      return attachPreviewHeaders(failRes, true);
    }

    // 2. Enforce gate on all non-exempt paths (public showcase & legal GETs stay reachable,
    //    while all interactive app routes, mutations, and functional APIs remain locked)
    if (!isAccessGateExemptPath(pathname, request.method)) {
      const cookieVal = request.cookies.get(ACCESS_GATE_COOKIE_NAME)?.value;
      const headerCode = request.headers.get(ACCESS_GATE_HEADER_NAME);
      const authorized =
        verifyAccessGateCookie(cookieVal) ||
        matchAccessGateCode(headerCode) !== null;

      if (!authorized) {
        const acceptHeader = (request.headers.get("accept") ?? "").toLowerCase();
        const isRscGet =
          !pathname.startsWith("/api/") &&
          (request.method === "GET" || request.method === "HEAD") &&
          (request.headers.get("rsc") === "1" ||
            request.headers.get("next-router-prefetch") === "1" ||
            acceptHeader.includes("text/x-component"));
        const isApiOrNonHtml =
          pathname.startsWith("/api/") ||
          (request.method !== "GET" && request.method !== "HEAD") ||
          (!isRscGet &&
            acceptHeader.length > 0 &&
            !acceptHeader.includes("text/html") &&
            !acceptHeader.includes("*/*"));

        if (isApiOrNonHtml) {
          const denied = NextResponse.json(
            {
              error:
                "Private preview access required. Verify your whitelisted email at /access.",
              code: "PRIVATE_PREVIEW_LOCKED",
            },
            { status: 401 },
          );
          denied.headers.set("Cache-Control", "private, no-store");
          return attachPreviewHeaders(denied, true);
        }

        const loginUrl = new URL("/access", request.url);
        const requestedTarget = sanitizeAccessNextPath(`${pathname}${search}`);
        if (requestedTarget !== "/") {
          loginUrl.searchParams.set("next", requestedTarget);
        }
        const redirectRes = NextResponse.redirect(loginUrl, 307);
        redirectRes.headers.set("Cache-Control", "private, no-store");
        return attachPreviewHeaders(redirectRes, true);
      }
    }
  }

  // Content negotiation for AI coding/retrieval agents requesting Markdown on `/`
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  const wantsMarkdown =
    accept.includes("text/markdown") && !accept.includes("text/html");

  if (wantsMarkdown && pathname === "/") {
    const response = NextResponse.rewrite(new URL("/llms.txt", request.url));
    response.headers.set("Content-Type", "text/markdown; charset=utf-8");
    response.headers.set("Vary", "Accept");
    if (!gateActive) {
      response.headers.set("Link", AGENT_LINK_HEADER);
    }
    return attachPreviewHeaders(response, gateActive);
  }

  const nextRes = NextResponse.next();
  if (!gateActive && pathname === "/") {
    nextRes.headers.append("Link", AGENT_LINK_HEADER);
    nextRes.headers.append("Vary", "Accept");
  }
  return attachPreviewHeaders(nextRes, gateActive);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
