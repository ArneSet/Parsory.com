import type { MetadataRoute } from "next";
import { isAccessGateEnabled } from "@/lib/security/access-gate";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (isAccessGateEnabled()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  const origin = getPublicAppOrigin();
  const disallow = ["/api/", "/dashboard", "/scan/", "/access"];

  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: "GPTBot", allow: "/", disallow },
      { userAgent: "OAI-SearchBot", allow: "/", disallow },
      { userAgent: "ClaudeBot", allow: "/", disallow },
      { userAgent: "PerplexityBot", allow: "/", disallow },
      { userAgent: "Google-Extended", allow: "/", disallow },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
