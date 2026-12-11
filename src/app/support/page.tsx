import type { Metadata } from "next";
import { SupportCenterClient } from "@/components/support/SupportCenterClient";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ask Parsory · Product, Integration & Support",
  description:
    "Ask about agent visibility, compare plans and find setup guidance for your website, Headless Kit or Hosted MCP. Get help with billing, sign-in and scan results.",
  alternates: { canonical: "/support" },
};

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; escalate?: string; lang?: string }>;
}) {
  const params = await searchParams;

  let initialEmail: string | null = null;
  try {
    const user = await getCurrentUser();
    initialEmail = user?.email ?? null;
  } catch {
    initialEmail = null;
  }

  return (
    <SupportCenterClient
      initialEmail={initialEmail}
      initialTopicId={params.topic ?? null}
      initialLocale={params.lang === "de" ? "de" : "en"}
      initialEscalate={params.escalate === "1"}
    />
  );
}
