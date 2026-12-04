import type { Metadata } from "next";
import { PricingSection } from "@/components/billing/PricingSection";

export const metadata: Metadata = {
  title: "Pricing — Free, Deep Audit Pass (8.99 €) & Pro Continuous (18.95 €/mo)",
  description:
    "Transparent EUR final prices for Parsory.com pursuant to § 19 UStG: Free public scans, 8.99 € one-time Deep Audit Pass (3 unlocks), and 18.95 €/month Pro Continuous (up to 5 domains + Remote MCP).",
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
