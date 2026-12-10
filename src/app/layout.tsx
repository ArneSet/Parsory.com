import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { AccessGateModal } from "@/components/access/AccessGateModal";
import { AuthModal } from "@/components/layout/AuthModal";
import { Footer } from "@/components/layout/Footer";
import { TopNavbar } from "@/components/layout/TopNavbar";
import { SupportLauncher } from "@/components/support/SupportLauncher";
import { LEGAL_ENTITY } from "@/config/legal";
import { AccessGateProvider } from "@/hooks/useAccessGate";
import { AuthModalProvider } from "@/hooks/useAuthModal";
import {
  ACCESS_GATE_COOKIE_NAME,
  isAccessGateEnabled,
  parseAccessGateAllowedEmails,
  parseAccessGateCodes,
  verifyAccessGateCookie,
} from "@/lib/security/access-gate";
import "./globals.css";

const sora = localFont({
  src: "./fonts/sora-latin.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-sora",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#06060A",
  colorScheme: "dark",
};

const APP_METADATA_BASE = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? LEGAL_ENTITY.websiteUrl);
  } catch {
    return new URL(LEGAL_ENTITY.websiteUrl);
  }
})();

export const metadata: Metadata = {
  title: {
    default: "Parsory — The Headless Surface Compiler & Sensory Layer",
    template: "%s | Parsory",
  },
  description:
    "Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface — Raw HTTP vs. Chromium diagnostics, Generative-UI preview, 10-file Kit & hosted endpoints.",
  metadataBase: APP_METADATA_BASE,
  alternates: {
    canonical: "/",
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      {
        rel: "mask-icon",
        url: "/safari-pinned-tab.svg",
        color: "#6A5CFF",
      },
    ],
  },
  openGraph: {
    title: "Parsory — The Headless Surface Compiler & Sensory Layer",
    description:
      "Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface without rebuilding your human storefront.",
    siteName: "Parsory",
    type: "website",
    images: [
      {
        url: "/brand/social/open-graph.png",
        width: 1200,
        height: 630,
        alt: "Parsory — Machine perception, made visible.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Parsory — The Headless Surface Compiler & Sensory Layer",
    description:
      "Compile any website into a live, callable MCP server and host-agnostic Headless Agent Surface without rebuilding your human storefront.",
    images: ["/brand/social/open-graph.png"],
  },
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://parsory.com/#organization",
      name: "Parsory",
      legalName: `${LEGAL_ENTITY.ownerName} (${LEGAL_ENTITY.legalFormDe})`,
      url: LEGAL_ENTITY.websiteUrl,
      email: LEGAL_ENTITY.emailPrimary,
      telephone: LEGAL_ENTITY.phoneDisplay,
      logo: "https://parsory.com/brand/icons/favicon-64.png",
      address: {
        "@type": "PostalAddress",
        streetAddress: LEGAL_ENTITY.street,
        postalCode: LEGAL_ENTITY.postalCode,
        addressLocality: LEGAL_ENTITY.city,
        addressCountry: "DE",
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://parsory.com/#website",
      name: "Parsory",
      url: LEGAL_ENTITY.websiteUrl,
      publisher: { "@id": "https://parsory.com/#organization" },
      description:
        "The Sensory Layer for the Agentic Web. Deterministic Playwright agent-readability audits, DOM perception maps, and host-agnostic 10-file Headless Transformation Kits.",
      potentialAction: {
        "@type": "SearchAction",
        target: "https://parsory.com/domain/{search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

const SOFTWARE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": "https://parsory.com/#application",
  name: "Parsory Headless Surface Compiler & Hosted MCP Layer",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: LEGAL_ENTITY.websiteUrl,
  publisher: { "@id": "https://parsory.com/#organization" },
  description:
    "Compiles any public website into a live hosted MCP server (/api/surface/<domain>/mcp), auto-synced /llms.txt & Server Card, and a 10-file host-agnostic Headless Transformation Kit.",
  offers: [
    {
      "@type": "Offer",
      name: "Free Tier",
      price: "0.00",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: "https://parsory.com/pricing",
    },
    {
      "@type": "Offer",
      name: "Headless Kit Pass (3 Unlocks)",
      price: "8.99",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: "https://parsory.com/pricing",
    },
    {
      "@type": "Offer",
      name: "Pro Continuous (Monthly)",
      price: "18.95",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: "https://parsory.com/pricing",
    },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const gateEnabled = isAccessGateEnabled();
  const accessCookie = cookieStore.get(ACCESS_GATE_COOKIE_NAME)?.value;
  const accessGateInitialState = {
    gateEnabled,
    unlocked: !gateEnabled || verifyAccessGateCookie(accessCookie),
    hasEmailWhitelist: gateEnabled ? parseAccessGateAllowedEmails().length > 0 : false,
    hasInviteCodes: gateEnabled ? parseAccessGateCodes().length > 0 : false,
  };

  return (
    <html
      lang="en"
      className={`${sora.variable} ${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(ORGANIZATION_JSON_LD),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(SOFTWARE_JSON_LD),
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col bg-[#06060A] text-[#E6E9F5] antialiased">
        <AccessGateProvider initialState={accessGateInitialState}>
          <AuthModalProvider>
            <TopNavbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <AuthModal />
            <AccessGateModal />
            <SupportLauncher />
          </AuthModalProvider>
        </AccessGateProvider>
      </body>
    </html>
  );
}
