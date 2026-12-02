import type { Metadata } from "next";
import { PricingSection } from "@/components/billing/PricingSection";

export const metadata: Metadata = {
  title: "Pricing — Free, Deep Audit Pass (9 €) & Pro Continuous (19 €/mo)",
  description:
    "Transparent EUR final prices for Parsory.com pursuant to § 19 UStG: Free public scans, 9 € one-time Deep Audit Pass (5 credits), and 19 €/month Pro Continuous.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const params = await searchParams;
  return <PricingSection checkoutStatus={params.checkout ?? null} />;
}
