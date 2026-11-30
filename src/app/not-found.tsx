import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GHOST_BUTTON, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100svh-var(--nav-height)-12rem)] w-full max-w-xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="parsory-tabular font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D8597]">
        HTTP 404 &middot; Not found
      </p>
      <h1 className="mt-3 text-balance font-display text-3xl font-semibold tracking-[-0.03em] text-[#F3F4F8] sm:text-[2.5rem] sm:leading-[1.1]">
        Nothing to perceive at this address.
      </h1>
      <p className="mt-4 text-pretty text-[15px] leading-relaxed text-[#9BA3B3]">
        The page, report or scan you are looking for does not exist or has moved. Scan a live URL instead, or head to
        the API reference.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
          Scan a website
          <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
        </Link>
        <Link href="/api-docs" className={cn(GHOST_BUTTON, "h-11 px-5 text-sm")}>
          API reference
        </Link>
      </div>
    </div>
  );
}
