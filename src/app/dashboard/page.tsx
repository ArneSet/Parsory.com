import { Suspense } from "react";
import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Manage monitored domains, view scan history, re-download Fix-Pack ZIP bundles, and manage Parsory API keys.",
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="h-64 animate-pulse rounded-2xl bg-[#131320]" />
        </div>
      }
    >
      <DashboardClient />
    </Suspense>
  );
}
