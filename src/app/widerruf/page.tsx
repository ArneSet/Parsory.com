import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
import { WithdrawalDe, WithdrawalEn } from "@/components/legal/LegalDocuments";

export const metadata: Metadata = {
  title: "Widerrufsbelehrung / Right of Withdrawal",
  description:
    "Gesetzliche 14-tägige Widerrufsbelehrung, Muster-Widerrufsformular und Hinweise nach § 356 Abs. 4 & 5 BGB für Parsory.com.",
  alternates: { canonical: "/widerruf" },
};

export default function WiderrufPage() {
  return (
    <LegalPage
      current="widerruf"
      defaultLang="de"
      titleDe="Widerrufsbelehrung"
      titleEn="Right of Withdrawal (Widerrufsbelehrung)"
      subtitleDe="14-tägiges Widerrufsrecht für Verbraucher, Muster-Formular und § 356 Abs. 4/5 BGB."
      subtitleEn="14-day B2C right of withdrawal, model form, and § 356(4)/(5) BGB digital execution."
      contentDe={<WithdrawalDe />}
      contentEn={<WithdrawalEn />}
    />
  );
}
