import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { PrivacyDe, PrivacyEn } from "@/components/legal/LegalDocuments";

export const metadata: Metadata = {
  title: "Datenschutzerklärung / Privacy Policy",
  description:
    "Informationen zur Verarbeitung personenbezogener Daten gemäß DSGVO und § 25 TDDDG auf Parsory.com.",
  alternates: { canonical: "/datenschutz" },
};

export default function DatenschutzPage() {
  return (
    <LegalPage
      current="datenschutz"
      defaultLang="de"
      titleDe="Datenschutzerklärung"
      titleEn="Privacy Policy (Datenschutzerklärung)"
      subtitleDe="Transparente Informationen gemäß DSGVO und § 25 TDDDG."
      subtitleEn="Transparent data processing disclosures under GDPR and § 25 TDDDG."
      contentDe={<PrivacyDe />}
      contentEn={<PrivacyEn />}
    />
  );
}
