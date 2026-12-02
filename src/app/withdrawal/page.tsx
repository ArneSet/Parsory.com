import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { WithdrawalDe, WithdrawalEn } from "@/components/legal/LegalDocuments";

export const metadata: Metadata = {
  title: "Right of Withdrawal (Widerrufsbelehrung)",
  description:
    "Statutory 14-day EU/German consumer withdrawal instruction, model form, and § 356(4)/(5) BGB digital execution rules.",
  alternates: { canonical: "/widerruf" },
};

export default function WithdrawalPage() {
  return (
    <LegalPage
      current="widerruf"
      defaultLang="en"
      titleDe="Widerrufsbelehrung"
      titleEn="Right of Withdrawal (Widerrufsbelehrung)"
      subtitleDe="14-tägiges Widerrufsrecht für Verbraucher, Muster-Formular und § 356 Abs. 4/5 BGB."
      subtitleEn="14-day B2C right of withdrawal, model form, and § 356(4)/(5) BGB digital execution."
      contentDe={<WithdrawalDe />}
      contentEn={<WithdrawalEn />}
    />
  );
}
