import type { Metadata } from "next";
import { CancelSubscriptionFlow } from "@/components/billing/CancelSubscriptionFlow";

export const metadata: Metadata = {
  title: "Cancel Subscription (§ 312k BGB) / Verträge hier kündigen",
  description:
    "2-step statutory cancellation flow under § 312k BGB for Parsory.com Pro Continuous subscriptions — no login required.",
  alternates: { canonical: "/kuendigen" },
};

export default function CancelSubscriptionPage() {
  return <CancelSubscriptionFlow defaultLang="en" />;
}
