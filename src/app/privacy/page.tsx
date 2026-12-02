import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { PrivacyDe, PrivacyEn } from "@/components/legal/LegalDocuments";

export const metadata: Metadata = {
  title: "Privacy Policy (Datenschutzerklärung)",
  description:
    "GDPR and § 25 TDDDG privacy disclosures for Parsory.com — zero tracking, locally hosted fonts, Resend OTP, and Stripe billing.",
  alternates: { canonical: "/datenschutz" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      current="datenschutz"
      defaultLang="en"
      titleDe="Datenschutzerklärung"
      titleEn="Privacy Policy (Datenschutzerklärung)"
      subtitleDe="Transparente Informationen gemäß DSGVO und § 25 TDDDG."
      subtitleEn="Transparent data processing disclosures under GDPR and § 25 TDDDG."
      contentDe={<PrivacyDe />}
      contentEn={<PrivacyEn />}
    />
  );
}
