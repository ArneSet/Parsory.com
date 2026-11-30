import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";

export const metadata: Metadata = {
  title: "Imprint",
  description: "Legal imprint for Parsory.com — An Orchspire Product.",
};

export default function ImprintPage() {
  return (
    <LegalPage current="imprint" title="Imprint">
      <p>
        <strong>Parsory.com &mdash; An Orchspire Product</strong>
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
