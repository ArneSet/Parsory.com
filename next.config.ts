import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Tested CSP compatible with Next.js App Router hydration, JSON-LD,
// Three.js / WebGL shaders (blob:/wasm-unsafe-eval), and Stripe Checkout/Portal.
// Note: unsafe-eval is omitted in production; kept only for Next dev HMR.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://checkout.stripe.com https://billing.stripe.com https://api.stripe.com",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src https://checkout.stripe.com https://billing.stripe.com",
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // The dev server only trusts localhost by default; 127.0.0.1:3010 must be
  // allowed explicitly or HMR and hydration silently fail there.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["playwright", "jsdom", "pg", "bullmq", "ioredis"],
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
      ...(isProd
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=63072000; includeSubDomains; preload",
            },
          ]
        : []),
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/llms.txt",
        headers: [
          { key: "Content-Type", value: "text/markdown; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        source: "/llms-full.txt",
        headers: [
          { key: "Content-Type", value: "text/markdown; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
    ];
  },
};

export default nextConfig;
