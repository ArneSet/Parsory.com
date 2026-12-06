import { Suspense } from "react";
import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Manage monitored domains, live Hosted MCP surfaces, scan history, Headless Kit ZIP bundles, and Parsory API keys.",
};

// Rendered per request so snippet origins follow the runtime NEXT_PUBLIC_APP_URL
// (the container image is built without it).
export const dynamic = "force-dynamic";

function DashboardFallback() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <div className="h-3 w-24 rounded bg-white/[0.06]" />
      <div className="mt-3 h-7 w-72 max-w-full rounded-md bg-white/[0.06]" />
      <div className="mt-8 h-24 rounded-2xl border border-white/[0.06] bg-[#101018]" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardClient publicOrigin={getPublicAppOrigin()} />
    </Suspense>
  );
}
