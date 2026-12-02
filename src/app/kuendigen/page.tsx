import type { Metadata } from "next";
import { CancelSubscriptionFlow } from "@/components/billing/CancelSubscriptionFlow";

export const metadata: Metadata = {
  title: "Verträge hier kündigen (§ 312k BGB) / Cancel Subscription",
  description:
    "Zweistufiger gesetzlicher Kündigungsbutton gemäß § 312k BGB für Parsory.com Pro Continuous — ohne Login, mit sofortiger E-Mail-Bestätigung.",
  alternates: { canonical: "/kuendigen" },
};

export default function KuendigenPage() {
  return <CancelSubscriptionFlow defaultLang="de" />;
}
