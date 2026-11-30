import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy policy for Parsory.com — An Orchspire Product.",
};

export default function PrivacyPage() {
  return (
    <LegalPage current="privacy" title="Privacy Policy">
      <p>
        Parsory collects only the minimum operational data needed to scan
        publicly accessible URLs, authenticate passwordless 6-digit email OTP
        sessions via Resend, and persist your saved domain monitoring
        projects.
      </p>
      <p>
        Session tokens are stored exclusively as salted/hashed references in
        PostgreSQL and delivered via <code>HttpOnly</code> cookies. One-time
        verification codes expire automatically after 10 minutes and are never
        stored in plaintext.
      </p>
      <p>
        Public domain reports only analyze publicly reachable web pages over
        HTTP/HTTPS on ports 80 and 443 and strictly block private or internal
        network ranges.
      </p>
    </LegalPage>
  );
}
