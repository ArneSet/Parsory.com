import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy policy for Parsory.com — An Orchspire Product.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#E6E9F5]">
        Privacy Policy
      </h1>
      <div className="space-y-4 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6 text-sm leading-relaxed text-[#9BA3B3]">
        <p>
          Parsory collects only the minimum operational data needed to scan
          publicly accessible URLs, authenticate passwordless 6-digit email OTP
          sessions via Resend, and persist your saved domain monitoring
          projects.
        </p>
        <p>
          Session tokens are stored exclusively as salted/hashed references in
          PostgreSQL and delivered via <code className="text-[#E6E9F5]">HttpOnly</code>{" "}
          cookies. One-time verification codes expire automatically after 10
          minutes and are never stored in plaintext.
        </p>
        <p>
          Public domain reports only analyze publicly reachable web pages over
          HTTP/HTTPS on ports 80 and 443 and strictly block private or internal
          network ranges.
        </p>
      </div>
    </div>
  );
}
