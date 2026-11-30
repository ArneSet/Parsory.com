"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { GHOST_BUTTON, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";

/** Server errors arrive as Error instances carrying a `digest` for log lookup. */
function digestOf(error: unknown): string | null {
  if (error instanceof Error && "digest" in error && typeof error.digest === "string") return error.digest;
  return null;
}

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = digestOf(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[calc(100svh-var(--nav-height)-12rem)] w-full max-w-xl flex-col justify-center px-4 py-20 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#FB7185]">Unexpected error</p>
      <h1 className="mt-3 text-balance font-display text-3xl font-semibold tracking-[-0.03em] text-[#F3F4F8] sm:text-[2.5rem] sm:leading-[1.1]">
        This view failed to render.
      </h1>
      <p className="mt-4 text-pretty text-[15px] leading-relaxed text-[#9BA3B3]">
        Something went wrong on our side. Retrying usually helps; if it keeps happening, start a fresh scan.
      </p>
      {digest && (
        <p className="mt-5 w-fit rounded-md border border-white/[0.08] bg-[#0B0B12] px-2.5 py-1.5 font-mono text-[11px] text-[#9BA3B3]">
          Reference <span className="text-[#E6E9F5]">{digest}</span>
        </p>
      )}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => retry()} className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
          <RefreshCw aria-hidden="true" className="h-4 w-4" />
          Try again
        </button>
        <Link href="/" className={cn(GHOST_BUTTON, "h-11 px-5 text-sm")}>
          Scan a website
        </Link>
      </div>
    </div>
  );
}
