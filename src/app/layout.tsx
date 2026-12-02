import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Sora } from "next/font/google";
import { AuthModal } from "@/components/layout/AuthModal";
import { Footer } from "@/components/layout/Footer";
import { TopNavbar } from "@/components/layout/TopNavbar";
import { AuthModalProvider } from "@/hooks/useAuthModal";
import "./globals.css";

const sora = Sora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#06060A",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  title: {
    default: "Parsory — The Sensory Layer for the Agentic Web",
    template: "%s | Parsory",
  },
  description:
    "Machine perception, made visible. Audit what AI crawlers and answer engines extract from any URL: raw HTML vs. hydrated DOM, crawler rules, JSON-LD and llms.txt.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://parsory.com",
  ),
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
    title: "Parsory — The Sensory Layer for the Agentic Web",
    description:
      "Machine perception, made visible. Agent-readability audits with a 0–100 score, DOM structure maps and a ready-to-ship llms.txt.",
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
    title: "Parsory — The Sensory Layer for the Agentic Web",
    description:
      "Machine perception, made visible. Agent-readability audits with a 0–100 score, DOM structure maps and a ready-to-ship llms.txt.",
    images: ["/brand/social/open-graph.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${sora.variable} ${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="flex min-h-screen flex-col bg-[#06060A] text-[#E6E9F5] antialiased">
        <AuthModalProvider>
          <TopNavbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <AuthModal />
        </AuthModalProvider>
      </body>
    </html>
  );
}
