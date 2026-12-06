import { NextResponse } from "next/server";
import { isAccessGateEnabled } from "@/lib/security/access-gate";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export const dynamic = "force-dynamic";

const DISALLOW_PATHS = ["/api/", "/dashboard", "/scan/", "/access"] as const;
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
] as const;

export function GET() {
  if (isAccessGateEnabled()) {
    return new NextResponse("User-agent: *\nDisallow: /\n", {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const origin = getPublicAppOrigin();
  const disallowLines = DISALLOW_PATHS.map((p) => `Disallow: ${p}`);

  const blocks: string[] = [
    [
      "User-agent: *",
      "Content-Signal: search=yes, ai-input=yes, ai-train=no",
      "Allow: /",
      ...disallowLines,
    ].join("\n"),
    ...AI_BOTS.map((bot) =>
      [`User-agent: ${bot}`, "Allow: /", ...disallowLines].join("\n"),
    ),
    `Sitemap: ${origin}/sitemap.xml`,
  ];

  return new NextResponse(`${blocks.join("\n\n")}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
