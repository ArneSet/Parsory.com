import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of service for Parsory.com — An Orchspire Product.",
};

export default function TermsPage() {
  return (
    <LegalPage current="terms" title="Terms of Service">
      <p>
        By using Parsory.com (&ldquo;An Orchspire Product&rdquo;), you agree
        to scan only publicly accessible websites and never attempt to probe
        private networks, bypass rate limits, or disrupt third-party
        infrastructure.
      </p>
      <p>
        All automated analysis scores, generated <code>llms.txt</code> files,
        and Fix-Pack recommendations are provided as deterministic engineering
        guidance on an &ldquo;as-is&rdquo; basis.
      </p>
    </LegalPage>
  );
}
