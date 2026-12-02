import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AccessGateClient } from "@/components/access/AccessGateClient";
import {
  ACCESS_GATE_COOKIE_NAME,
  isAccessGateEnabled,
  parseAccessGateAllowedEmails,
  parseAccessGateCodes,
  sanitizeAccessNextPath,
  verifyAccessGateCookie,
} from "@/lib/security/access-gate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Preview Access",
  description: "Authorized invite-only testing gate for Parsory.com.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function AccessGatePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeAccessNextPath(params.next);

  if (!isAccessGateEnabled()) {
    redirect(nextPath);
  }

  const cookieStore = await cookies();
  const existingCookie = cookieStore.get(ACCESS_GATE_COOKIE_NAME)?.value;
  if (verifyAccessGateCookie(existingCookie)) {
    redirect(nextPath);
  }

  const hasEmailWhitelist = parseAccessGateAllowedEmails().length > 0;
  const hasInviteCodes = parseAccessGateCodes().length > 0;

  const initialError =
    params.error === "invalid"
      ? "That invite link is invalid or has been revoked. Request a code with your whitelisted email below."
      : null;

  return (
    <AccessGateClient
      nextPath={nextPath}
      hasEmailWhitelist={hasEmailWhitelist}
      hasInviteCodes={hasInviteCodes}
      initialError={initialError}
    />
  );
}
