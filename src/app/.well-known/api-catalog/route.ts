import { NextResponse } from "next/server";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export const dynamic = "force-dynamic";

export function GET() {
  const origin = getPublicAppOrigin();
  const payload = {
    linkset: [
      {
        anchor: `${origin}/api/v1/scan`,
        "service-desc": [
          {
            href: `${origin}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${origin}/api-docs`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${origin}/api/health`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${origin}/api/mcp`,
        "service-desc": [
          {
            href: `${origin}/.well-known/mcp/server-card.json`,
            type: "application/json",
          },
        ],
        "service-doc": [
          {
            href: `${origin}/api-docs`,
            type: "text/html",
          },
        ],
        describedby: [
          {
            href: `${origin}/llms.txt`,
            type: "text/markdown",
          },
        ],
      },
    ],
  };

  return new NextResponse(JSON.stringify(payload, null, 2) + "\n", {
    status: 200,
    headers: {
      "Content-Type":
        'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
