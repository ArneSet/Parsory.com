import { NextResponse, type NextRequest } from "next/server";

/**
 * Next.js 16 Proxy: supports `Accept: text/markdown` content negotiation on `/`
 * so AI coding and retrieval agents requesting Markdown directly receive
 * Parsory's machine-readable `/llms.txt` index (`text/markdown; charset=utf-8`).
 */
export function proxy(request: NextRequest) {
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  const wantsMarkdown =
    accept.includes("text/markdown") && !accept.includes("text/html");

  if (wantsMarkdown && request.nextUrl.pathname === "/") {
    const response = NextResponse.rewrite(new URL("/llms.txt", request.url));
    response.headers.set("Content-Type", "text/markdown; charset=utf-8");
    response.headers.set("Vary", "Accept");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
