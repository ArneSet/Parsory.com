import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { GHOST_BUTTON, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = {
  title: "Rate limit reached",
  robots: { index: false, follow: false },
};

export default function RateLimitedPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100svh-var(--nav-height)-12rem)] w-full max-w-xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="inline-flex items-center gap-2 text-[13px] font-medium text-[#FFB27A]">
        <Clock aria-hidden="true" className="h-4 w-4" />
        <span className="font-mono tabular-nums">429</span> &middot; Too many requests
      </p>
      <h1 className="mt-3 text-balance font-display text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F6FA] sm:text-[2.6rem]">
        Scanner rate limit reached.
      </h1>
      <p className="mt-4 text-pretty text-[15px] leading-relaxed text-[#9BA3B3]">
        You have temporarily exceeded the scan quota for your current window. Wait a few minutes and
        try again, or upgrade to <strong className="text-[#F5F6FA]">Pro Continuous</strong> for
        higher throughput, unlimited deep scans, and API access.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/pricing" className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
          View Pro plans
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        <Link href="/" className={cn(GHOST_BUTTON, "h-11 px-5 text-sm")}>
          Back to scanner
        </Link>
      </div>
    </div>
  );
}
