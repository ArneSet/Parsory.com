import type { MetadataRoute } from "next";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export default function robots(): MetadataRoute.Robots {
  const origin = getPublicAppOrigin();
  const disallow = ["/api/", "/dashboard", "/scan/"];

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
