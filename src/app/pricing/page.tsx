import type { Metadata } from "next";
import { PricingSection } from "@/components/billing/PricingSection";

export const metadata: Metadata = {
  title: "Pricing — Free, Headless Kit Pass (8.99 €) & Pro Continuous (18.95 €/mo)",
  description:
    "Transparent EUR final prices for Parsory.com pursuant to § 19 UStG: Free public audits, 8.99 € one-time Headless Kit Pass (3 unlocks), and 18.95 €/month Pro Continuous (Hosted Live MCP Surfaces for up to 5 domains + Remote MCP).",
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
