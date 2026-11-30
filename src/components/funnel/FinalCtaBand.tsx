import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InlineScanForm } from "./InlineScanForm";

/** Quiet, high-impact closing band with a working scanner — no scroll back to the hero. */
export function FinalCtaBand() {
  return (
    <section aria-labelledby="final-cta-heading" className="relative border-t border-white/[0.06] bg-[#09090F]">
      <div className="mx-auto w-full max-w-3xl px-4 py-24 text-center sm:px-6 lg:py-28">
        <h2
          id="final-cta-heading"
          className="text-balance font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.04em] text-[#F3F4F8] sm:text-5xl"
        >
          Audit your domain in under five seconds.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-balance text-[15px] leading-relaxed text-[#9BA3B3] sm:text-base">
          Free, no login. Raw HTML vs. hydrated DOM, crawler rules, JSON-LD — and a Fix-Pack your team can ship
          today.
        </p>

        <div className="mx-auto mt-9 max-w-[42rem]">
          <InlineScanForm />
        </div>

        <Link
          href="/api-docs"
          className="group mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[13px] font-medium text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F3F4F8] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
        >
          Automate it with the API
          <ArrowRight
            aria-hidden="true"
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </section>
  );
}
