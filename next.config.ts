import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // The dev server only trusts localhost by default; 127.0.0.1:3010 must be
  // allowed explicitly or HMR and hydration silently fail there.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["playwright", "jsdom", "pg", "bullmq", "ioredis"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
