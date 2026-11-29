import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: {
    default: "Parsory — The Sensory Layer for the Agentic Web",
    template: "%s | Parsory",
  },
  description:
    "Machine perception, made visible. See how AI agents and machines parse, perceive, and understand any website in seconds.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://parsory.com",
  ),
  openGraph: {
    title: "Parsory — The Sensory Layer for the Agentic Web",
    description:
      "Machine perception, made visible. Instant deterministic AI-agent readability audits, DOM structure maps, and auto-generated llms.txt.",
    siteName: "Parsory",
    type: "website",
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
      <body className="flex min-h-screen flex-col bg-[#0B0B12] text-[#E6E9F5] antialiased">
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
