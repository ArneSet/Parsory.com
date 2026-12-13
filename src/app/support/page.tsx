import type { Metadata } from "next";
import { SupportCenterClient } from "@/components/support/SupportCenterClient";
import { getAnonToken, getCurrentUser } from "@/lib/auth/session";
import type { SupportScanOption } from "@/lib/support/ticket-scans";
import { loadSupportScanOptions } from "@/lib/support/ticket-scans.server";
import { sanitizeInternalPath } from "@/lib/support/validation";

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
  searchParams: Promise<{
    topic?: string;
    escalate?: string;
    lang?: string;
    from?: string;
  }>;
}) {
  const params = await searchParams;
  const initialSourcePath = sanitizeInternalPath(params.from) ?? null;

  let initialEmail: string | null = null;
  let userId: string | null = null;
  try {
    const user = await getCurrentUser();
    initialEmail = user?.email ?? null;
    userId = user?.id ?? null;
  } catch {
    initialEmail = null;
  }

  // The visitor's own scans feed the ticket's domain and scan pickers. Guests
  // see the unclaimed scans of their anonymous browser token.
  let scanOptions: SupportScanOption[] = [];
  try {
    const anonToken = userId ? null : await getAnonToken();
    scanOptions = await loadSupportScanOptions({ userId, anonToken });
  } catch {
    scanOptions = [];
  }

  return (
    <SupportCenterClient
      initialEmail={initialEmail}
      scanOptions={scanOptions}
      initialTopicId={params.topic ?? null}
      initialLocale={params.lang === "de" ? "de" : "en"}
      initialEscalate={params.escalate === "1"}
      initialSourcePath={initialSourcePath}
    />
  );
}
