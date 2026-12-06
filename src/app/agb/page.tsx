import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { TermsDe, TermsEn } from "@/components/legal/LegalDocuments";

export const metadata: Metadata = {
  title: "AGB / Terms of Service",
  description:
    "Allgemeine Geschäftsbedingungen für Parsory.com — Free Tier, Headless Kit Pass (8,99 €) und Pro Continuous (18,95 €/Monat).",
  alternates: { canonical: "/agb" },
};

export default function AgbPage() {
  return (
    <LegalPage
      current="agb"
      defaultLang="de"
      titleDe="Allgemeine Geschäftsbedingungen (AGB)"
      titleEn="Terms of Service (AGB)"
      subtitleDe="Vertragsbedingungen, Scanner-Nutzungsregeln, § 19 UStG und Haftungsbeschränkung."
      subtitleEn="Contract terms, acceptable scanning policy, § 19 UStG, and liability provisions."
      contentDe={<TermsDe />}
      contentEn={<TermsEn />}
    />
  );
}
