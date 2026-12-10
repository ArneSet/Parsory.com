import type { Metadata } from "next";
import { SupportCenterClient } from "@/components/support/SupportCenterClient";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Support & Self-Service Center",
  description:
    "Instant deterministic troubleshooting for Parsory billing (§ 19 UStG), § 312k BGB cancellation, OTP sign-in, scanner errors, Headless Kit ZIPs, and Hosted MCP setup.",
  alternates: { canonical: "/support" },
};

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; escalate?: string }>;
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
      initialEscalate={params.escalate === "1"}
    />
  );
}
