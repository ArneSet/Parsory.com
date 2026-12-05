import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { TermsDe, TermsEn } from "@/components/legal/LegalDocuments";

export const metadata: Metadata = {
  title: "Terms of Service (AGB)",
  description:
    "Terms of Service for Parsory.com — Headless Surface Compiler, Headless Kit Pass, Pro Continuous, acceptable use, and German law.",
  alternates: { canonical: "/agb" },
};

export default function TermsPage() {
  return (
    <LegalPage
      current="agb"
      defaultLang="en"
      titleDe="Allgemeine Geschäftsbedingungen (AGB)"
      titleEn="Terms of Service (AGB)"
      subtitleDe="Vertragsbedingungen, Scanner-Nutzungsregeln, § 19 UStG und Haftungsbeschränkung."
      subtitleEn="Contract terms, acceptable scanning policy, § 19 UStG, and liability provisions."
      contentDe={<TermsDe />}
      contentEn={<TermsEn />}
    />
  );
}
