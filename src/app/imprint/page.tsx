import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";

export const metadata: Metadata = {
  title: "Imprint",
  description: "Legal imprint for Parsory.com — An Orchspire Product.",
};

export default function ImprintPage() {
  return (
    <LegalPage current="imprint" title="Imprint">
      <p className="font-semibold text-[#E6E9F5]">
        Parsory.com &mdash; An Orchspire Product
      </p>
      <p>
        Responsible for content in accordance with applicable statutory
        disclosure requirements: Orchspire / Arne Setkewitz.
      </p>
      <p>
        Contact: <a href="mailto:support@parsory.com">support@parsory.com</a>
      </p>
    </LegalPage>
  );
}
