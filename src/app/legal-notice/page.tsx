import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { ImpressumDe, ImpressumEn } from "@/components/legal/LegalDocuments";
import { getVatId } from "@/config/legal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Legal Notice (Impressum)",
  description:
    "Statutory disclosures pursuant to § 5 DDG and § 18 Abs. 2 MStV for Parsory.com — An Orchspire Product.",
  alternates: { canonical: "/impressum" },
};

export default function LegalNoticePage() {
  const vatId = getVatId();
  return (
    <LegalPage
      current="impressum"
      defaultLang="en"
      titleDe="Impressum"
      titleEn="Legal Notice (Impressum)"
      subtitleDe="Pflichtangaben gemäß § 5 DDG, § 18 Abs. 2 MStV und § 36 VSBG."
      subtitleEn="Statutory disclosures under § 5 DDG, § 18(2) MStV, and § 36 VSBG."
      contentDe={<ImpressumDe vatId={vatId} />}
      contentEn={<ImpressumEn vatId={vatId} />}
    />
  );
}
